
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// Share the public Supabase configuration with the same-origin HTML storefront.
if (typeof window !== 'undefined') {
  window.AUREVE_SUPABASE_CONFIG = {
    url: import.meta.env.VITE_SUPABASE_URL,
    key: import.meta.env.VITE_SUPABASE_ANON_KEY
  }
}

const emptyForm = {
  name: '',
  description: '',
  price: '',
  category: "Men's Fashion",
  image_url: '',
  sizes: '',
  stock: '0'
}

export default function App() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [products, setProducts] = useState([])
  const [editingId, setEditingId] = useState(null)
  const [message, setMessage] = useState('')
  const [imageFile, setImageFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [uploading, setUploading] = useState(false)
  const [form, setForm] = useState(emptyForm)

  async function checkUser(session) {
    if (!session?.user) {
      setUser(null)
      setLoading(false)
      return
    }

    const { data } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', session.user.id)
      .single()

    if (data?.role === 'admin') {
      setUser(session.user)
    } else {
      await supabase.auth.signOut()
      setUser(null)
    }

    setLoading(false)
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      checkUser(data.session)
    })

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => checkUser(session)
    )

    return () => listener.subscription.unsubscribe()
  }, [])

  async function login(e) {
    e.preventDefault()
    setError('')

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    })

    if (error) {
      setError(error.message)
      return
    }

    await checkUser(data.session)
  }

  async function loadProducts() {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setMessage(error.message)
      return
    }

    setProducts(data || [])
  }

  useEffect(() => {
    if (user) loadProducts()
  }, [user])

  function updateForm(e) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  function chooseImage(e) {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setMessage('Please select an image file.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage('Image must be smaller than 5 MB.')
      return
    }

    setImageFile(file)
    setPreview(URL.createObjectURL(file))
    setMessage('')
  }

  async function uploadImage() {
    if (!imageFile) return form.image_url

    const safeName = imageFile.name.replace(/[^a-zA-Z0-9.-]/g, '-')
    const filePath = `${Date.now()}-${safeName}`

    const { error } = await supabase.storage
      .from('product-images')
      .upload(filePath, imageFile, {
        cacheControl: '3600',
        upsert: false
      })

    if (error) throw error

    const { data } = supabase.storage
      .from('product-images')
      .getPublicUrl(filePath)

    return data.publicUrl
  }

  async function saveProduct(e) {
    e.preventDefault()
    setUploading(true)
    setMessage('Saving product...')

    try {
      const imageUrl = await uploadImage()

      const product = {
        name: form.name.trim(),
        description: form.description,
        price: Number(form.price),
        category: form.category,
        image_url: imageUrl,
        sizes: form.sizes.split(',').map(s => s.trim()).filter(Boolean),
        stock: Number(form.stock),
        active: true
      }

      const result = editingId
        ? await supabase.from('products').update(product).eq('id', editingId)
        : await supabase.from('products').insert([product])

      if (result.error) throw result.error

      setMessage(editingId ? 'Product updated successfully!' : 'Product added successfully!')
      setEditingId(null)
      setForm(emptyForm)
      setImageFile(null)
      setPreview('')
      await loadProducts()
    } catch (error) {
      setMessage(error.message || 'Something went wrong.')
    } finally {
      setUploading(false)
    }
  }

  function editProduct(product) {
    setEditingId(product.id)
    setForm({
      name: product.name || '',
      description: product.description || '',
      price: String(product.price ?? ''),
      category: product.category || "Men's Fashion",
      image_url: product.image_url || '',
      sizes: (product.sizes || []).join(', '),
      stock: String(product.stock ?? 0)
    })
    setImageFile(null)
    setPreview(product.image_url || '')
    setMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelEdit() {
    setEditingId(null)
    setForm(emptyForm)
    setImageFile(null)
    setPreview('')
    setMessage('')
  }

  async function deleteProduct(id) {
    if (!window.confirm('Are you sure you want to delete this product?')) return

    const { error } = await supabase.from('products').delete().eq('id', id)

    if (error) {
      setMessage(error.message)
      return
    }

    setMessage('Product deleted!')
    await loadProducts()
  }

  async function logout() {
    await supabase.auth.signOut()
    setUser(null)
  }

  const inputStyle = {
    width: '100%',
    padding: 12,
    margin: '7px 0 16px',
    boxSizing: 'border-box',
    border: '1px solid #d8d0c5',
    borderRadius: 5,
    background: '#fff'
  }

  if (loading) return <h2 style={{ padding: 30 }}>Loading...</h2>

  if (window.location.pathname === '/admin') {
    if (!user) {
      return (
        <div style={{
          maxWidth: 400,
          margin: '100px auto',
          padding: 30,
          fontFamily: 'Arial',
          background: '#f7f3ed',
          borderRadius: 10
        }}>
          <h1 style={{ letterSpacing: 4 }}>AUREVE</h1>
          <p>ADMIN LOGIN</p>
          <form onSubmit={login}>
            <input
              type="email"
              placeholder="Admin Email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              style={inputStyle}
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              style={inputStyle}
            />
            <button style={{ width: '100%', padding: 13, background: '#29231f', color: 'white', border: 0 }}>
              LOGIN
            </button>
          </form>
          {error && <p style={{ color: 'red' }}>{error}</p>}
        </div>
      )
    }

    return (
      <main style={{
        maxWidth: 1100,
        margin: 'auto',
        padding: 25,
        fontFamily: 'Arial, sans-serif',
        color: '#29231f'
      }}>
        <header style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 15
        }}>
          <div>
            <h1 style={{ letterSpacing: 5 }}>AUREVE</h1>
            <p>ADMIN DASHBOARD · {user.email}</p>
          </div>
          <button onClick={logout} style={{ padding: 12 }}>LOGOUT</button>
        </header>

        <hr />

        <h2>{editingId ? 'Edit Product' : 'Add New Product'}</h2>

        <form onSubmit={saveProduct}>
          <label>Product Name</label>
          <input name="name" value={form.name} onChange={updateForm}
            placeholder="Product name" required style={inputStyle} />

          <label>Description</label>
          <textarea name="description" value={form.description}
            onChange={updateForm} placeholder="Product description"
            style={inputStyle} />

          <label>Price (BDT)</label>
          <input name="price" type="number" min="0" step="0.01"
            value={form.price} onChange={updateForm}
            placeholder="2500" required style={inputStyle} />

          <label>Category</label>
          <select name="category" value={form.category}
            onChange={updateForm} style={inputStyle}>
            <option>Men's Fashion</option>
            <option>Women's Fashion</option>
            <option>Accessories</option>
          </select>

          <label>Product Image</label>
          <input
            type="file"
            accept="image/*"
            onChange={chooseImage}
            style={inputStyle}
          />

          <p style={{ fontSize: 13, color: '#777' }}>
            Choose an image from your computer. Maximum size: 5 MB.
          </p>

          {preview && (
            <div style={{ margin: '12px 0 20px' }}>
              <p>Image Preview</p>
              <img
                src={preview}
                alt="Product preview"
                style={{
                  width: 180,
                  height: 200,
                  objectFit: 'cover',
                  borderRadius: 6,
                  border: '1px solid #ddd'
                }}
              />
              <br />
              <button
                type="button"
                onClick={() => {
                  setImageFile(null)
                  setPreview(form.image_url || '')
                }}
                style={{ marginTop: 8, padding: 8 }}
              >
                Cancel New Image
              </button>
            </div>
          )}

          <label>Or use an Image URL</label>
          <input
            name="image_url"
            value={form.image_url}
            onChange={e => {
              updateForm(e)
              if (!imageFile) setPreview(e.target.value)
            }}
            placeholder="https://..."
            style={inputStyle}
          />

          <label>Sizes (comma separated)</label>
          <input name="sizes" value={form.sizes} onChange={updateForm}
            placeholder="S, M, L, XL" style={inputStyle} />

          <label>Stock Quantity</label>
          <input name="stock" type="number" min="0"
            value={form.stock} onChange={updateForm}
            style={inputStyle} />

          <button type="submit" disabled={uploading}
            style={{
              padding: 14,
              background: '#29231f',
              color: 'white',
              border: 0,
              cursor: 'pointer'
            }}>
            {uploading ? 'SAVING...' : editingId ? 'UPDATE PRODUCT' : 'ADD PRODUCT'}
          </button>

          {editingId && (
            <button type="button" onClick={cancelEdit}
              style={{ padding: 14, marginLeft: 10 }}>
              CANCEL
            </button>
          )}
        </form>

        {message && <p style={{ marginTop: 15 }}>{message}</p>}

        <hr />

        <h2>All Products ({products.length})</h2>

        {products.length === 0 && <p>No products added yet.</p>}

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 18
        }}>
          {products.map(product => (
            <section key={product.id} style={{
              border: '1px solid #ddd',
              padding: 15,
              background: '#faf8f5',
              borderRadius: 7
            }}>
              {product.image_url && (
                <img src={product.image_url} alt={product.name}
                  style={{
                    width: '100%',
                    height: 220,
                    objectFit: 'cover',
                    borderRadius: 5
                  }} />
              )}
              <h3>{product.name}</h3>
              <p>৳{product.price} | {product.category}</p>
              <p>Stock: {product.stock}</p>
              <p>Sizes: {(product.sizes || []).join(', ') || 'N/A'}</p>
              <button onClick={() => editProduct(product)}>EDIT</button>
              <button onClick={() => deleteProduct(product.id)}
                style={{ marginLeft: 8 }}>DELETE</button>
            </section>
          ))}
        </div>
      </main>
    )
  }

  // Prevent an infinite iframe loop if public/aureve.html is missing.
  // When the HTML file exists in Vite's public folder, Vite serves it directly.
  if (window.location.pathname === '/aureve.html') {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        background: '#F5F1E8',
        color: '#35251E',
        fontFamily: 'Arial, sans-serif',
        textAlign: 'center'
      }}>
        <div>
          <h1 style={{ letterSpacing: 5 }}>AUREVE</h1>
          <h2>Storefront HTML file not found</h2>
          <p>Place the file named <b>aureve.html</b> inside <b>aureve-app/public/</b>.</p>
          <p>Then refresh this page.</p>
          <a href="/" style={{ color: '#8B7258' }}>Return to home</a>
        </div>
      </div>
    )
  }

  return (
    <iframe
      src="/aureve.html"
      title="AUREVE Store"
      style={{
        width: '100%',
        height: '100vh',
        border: 'none',
        display: 'block'
      }}
    />
  )
}
