import { fal } from '@fal-ai/client';

const MAX_BYTES = 5 * 1024 * 1024;

function decodeImage(value, label) {
  if (typeof value !== 'string') throw new Error(`Missing ${label} image`);
  if (value.startsWith('data:')) {
    const match = value.match(/^data:(image\/(?:jpeg|png|webp));base64,([\s\S]+)$/i);
    if (!match) throw new Error(`${label} must be a JPG, PNG or WebP image`);
    const buffer = Buffer.from(match[2], 'base64');
    if (!buffer.length || buffer.length > MAX_BYTES) throw new Error(`${label} image is too large`);
    return { buffer, contentType: match[1].toLowerCase() };
  }
  return null;
}

async function uploadImage(value, label) {
  const decoded = decodeImage(value, label);
  if (decoded) {
    const ext = decoded.contentType.split('/')[1];
    return fal.storage.upload(new File([decoded.buffer], `${label.toLowerCase()}.${ext}`, { type: decoded.contentType }));
  }
  if (!/^https:\/\//i.test(value)) throw new Error(`${label} image URL is invalid`);
  const response = await fetch(value);
  if (!response.ok) throw new Error(`Could not load ${label.toLowerCase()} image`);
  const contentType = (response.headers.get('content-type') || '').split(';')[0];
  if (!['image/jpeg','image/png','image/webp'].includes(contentType)) throw new Error(`${label} must be JPG, PNG or WebP`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length || buffer.length > MAX_BYTES) throw new Error(`${label} image is too large`);
  const ext = contentType.split('/')[1];
  return fal.storage.upload(new File([buffer], `${label.toLowerCase()}.${ext}`, { type: contentType }));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!process.env.FAL_KEY) return res.status(503).json({ error: 'AI fitting is not connected yet. Add FAL_KEY in Vercel project environment variables.' });
  try {
    const { personImage, garmentImage } = req.body || {};
    if (!personImage || !garmentImage) return res.status(400).json({ error: 'Please provide both your photo and a product image.' });
    fal.config({ credentials: process.env.FAL_KEY });
    const [personUrl, garmentUrl] = await Promise.all([
      uploadImage(personImage, 'Person'),
      uploadImage(garmentImage, 'Garment')
    ]);
    const result = await fal.subscribe('fal-ai/image-apps-v2/virtual-try-on', {
      input: { person_image_url: personUrl, clothing_image_url: garmentUrl, preserve_pose: true, enable_safety_checker: true }
    });
    const outputUrl = result.data?.images?.[0]?.url || result.data?.image?.url;
    if (!outputUrl) throw new Error('The fitting model did not return an image. Please try another photo.');
    let styleNote = '';
    try {
      const review = await fal.subscribe('openrouter/router/vision', {
        input: {
          image_urls: [personUrl, garmentUrl, outputUrl],
          model: 'google/gemini-2.5-flash',
          temperature: 0.35,
          max_tokens: 180,
          system_prompt: 'You are a respectful fashion stylist for AUREVE. Comment only on clothing colour harmony and styling. Do not infer ethnicity, identity, health, age, attractiveness, or make judgments about the person. Skin tone is an approximate visual observation affected by lighting; phrase it cautiously. Do not claim exact fit or measurements from an image. Answer in concise, friendly English in 2-3 sentences.',
          prompt: 'Image 1 is the customer photo, image 2 is the selected garment, image 3 is the virtual try-on result. Give a short styling note: how the garment colour appears alongside the visible skin tone, whether the contrast looks balanced, and one useful pairing suggestion. If lighting makes skin tone uncertain, say so.'
        }
      });
      styleNote = review.data?.output || '';
    } catch (reviewError) {
      console.warn('AUREVE style review unavailable:', reviewError?.message);
    }
    return res.status(200).json({ imageUrl: outputUrl, styleNote, requestId: result.requestId || null });
  } catch (error) {
    console.error('AUREVE try-on failed:', error);
    return res.status(500).json({ error: error.message || 'AI fitting failed. Please try again.' });
  }
}
