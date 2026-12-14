const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
export async function api(path, method = 'GET', data) {
  const token = sessionStorage.token
  const file = data instanceof File
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(data
        ? { 'Content-Type': file ? data.type : 'application/json' }
        : {}),
    },
    body: file ? data : JSON.stringify(data),
  })
  const json = await response.json()
  if (!response.ok) throw Error(json.error || 'Request failed')
  return json
}
export const money = (value) => '₹' + value.toLocaleString('en-IN')
export function launch(options, user, handler) {
  return new Promise((resolve, reject) => {
    function open() {
      const payment = new window.Razorpay({
        ...options,
        name: 'Lumos • Test mode',
        prefill: { email: user.email, name: user.name },
        handler: async (result) => {
          try {
            await handler(result)
            resolve()
          } catch (error) {
            reject(error)
          }
        },
        modal: { ondismiss: resolve },
      })
      payment.open()
    }
    if (window.Razorpay) return open()
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onerror = () => reject(Error('Cannot load Razorpay'))
    script.onload = open
    document.head.append(script)
  })
}
