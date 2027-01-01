const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const REPLICATE_API = 'https://api.replicate.com/v1';

function validateImage(value, label) {
  if (typeof value !== 'string') throw new Error(`Missing ${label} image`);
  if (value.startsWith('data:')) {
    const match = value.match(/^data:image\/(?:jpeg|png|webp);base64,([\s\S]+)$/i);
    if (!match) throw new Error(`${label} must be a JPG, PNG or WebP image`);
    const bytes = Buffer.from(match[1], 'base64').length;
    if (!bytes || bytes > MAX_IMAGE_BYTES) throw new Error(`${label} image is too large (max 3 MB)`);
    return value;
  }
  if (!/^https:\/\//i.test(value)) throw new Error(`${label} image URL is invalid`);
  return value;
}

async function replicateRequest(path, token, options = {}) {
  const response = await fetch(`${REPLICATE_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data.detail || data.error || data.title || `Replicate request failed (${response.status})`;
    throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
  }
  return data;
}

async function createPrediction(model, input, token) {
  return replicateRequest(`/models/${model}/predictions`, token, {
    method: 'POST',
    headers: { Prefer: 'wait=1' },
    body: JSON.stringify({ input })
  });
}

function predictionImage(output) {
  const item = Array.isArray(output) ? output[0] : output;
  if (typeof item === 'string') return item;
  if (item && typeof item === 'object') return item.url || item.href || null;
  return null;
}

function predictionText(output) {
  if (typeof output === 'string') return output.trim();
  if (Array.isArray(output)) return output.filter(item => typeof item === 'string').join('').trim();
  return '';
}

export default async function handler(req, res) {
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) return res.status(503).json({ error: 'AI fitting is not connected yet. Add REPLICATE_API_TOKEN in Vercel project environment variables.' });

  try {
    if (req.method === 'POST') {
      const { personImage, garmentImage } = req.body || {};
      if (!personImage || !garmentImage) return res.status(400).json({ error: 'Please provide both your photo and a product image.' });
      const person = validateImage(personImage, 'Person');
      const garment = validateImage(garmentImage, 'Garment');

      const [tryOn, style] = await Promise.all([
        createPrediction('prunaai/p-image-try-on', {
          person_image: person,
          garment_images: [garment],
          turbo: true,
          output_format: 'jpg',
          output_quality: 90,
          preserve_input_size: true
        }, token),
        createPrediction('google/gemini-2.5-flash', {
          images: [person, garment],
          prompt: 'Image 1 is a customer photo and image 2 is a clothing product. Give a short, respectful fashion-styling comment in 2 sentences. Carefully describe how the garment colour harmonizes with the visible skin tone and whether the contrast feels balanced, then suggest one complementary colour or styling detail. Mention that lighting can affect skin-tone appearance. Do not infer ethnicity, identity, health, age, attractiveness, or body measurements.',
          system_instruction: 'You are a respectful professional fashion stylist for AUREVE. Comment only on visible clothing colour harmony and styling. Never judge the person.',
          temperature: 0.35,
          max_output_tokens: 130,
          thinking_budget: 0
        }, token).catch(error => ({ error: error.message }))
      ]);

      if (!tryOn.id) throw new Error('Replicate did not return a try-on job ID.');
      return res.status(202).json({
        predictionId: tryOn.id,
        stylePredictionId: style?.id || null,
        status: tryOn.status || 'starting'
      });
    }

    if (req.method === 'GET') {
      const predictionId = String(req.query?.predictionId || '');
      const stylePredictionId = String(req.query?.stylePredictionId || '');
      if (!/^[a-z0-9]+$/i.test(predictionId)) return res.status(400).json({ error: 'Invalid prediction ID.' });

      const [tryOn, style] = await Promise.all([
        replicateRequest(`/predictions/${predictionId}`, token),
        stylePredictionId && /^[a-z0-9]+$/i.test(stylePredictionId)
          ? replicateRequest(`/predictions/${stylePredictionId}`, token).catch(error => ({ status: 'failed', error: error.message }))
          : Promise.resolve({ status: 'failed' })
      ]);

      if (['failed', 'canceled'].includes(tryOn.status)) {
        return res.status(200).json({ done: true, status: tryOn.status, error: tryOn.error || 'AI fitting failed. Please try another photo.' });
      }
      const imageUrl = tryOn.status === 'succeeded' ? predictionImage(tryOn.output) : null;
      const styleDone = ['succeeded', 'failed', 'canceled'].includes(style.status);
      const styleNote = style.status === 'succeeded' ? predictionText(style.output) : '';
      const done = tryOn.status === 'succeeded' && !!imageUrl && styleDone;
      return res.status(200).json({
        done,
        status: tryOn.status,
        imageUrl,
        styleNote,
        styleStatus: style.status,
        error: tryOn.status === 'succeeded' && !imageUrl ? 'The fitting model did not return an image. Please try another photo.' : null
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('AUREVE Replicate try-on failed:', error);
    return res.status(500).json({ error: error.message || 'AI fitting failed. Please try again.' });
  }
}
