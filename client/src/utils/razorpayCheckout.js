let sdkPromise = null;

export function loadRazorpaySdk() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout is only available in the browser.'));
  }
  if (window.Razorpay) {
    return Promise.resolve(window.Razorpay);
  }
  if (sdkPromise) {
    return sdkPromise;
  }

  sdkPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.Razorpay) resolve(window.Razorpay);
        else {
          sdkPromise = null;
          reject(new Error('Razorpay Checkout failed to initialize.'));
        }
      });
      existing.addEventListener('error', () => {
        sdkPromise = null;
        reject(new Error('Could not load Razorpay Checkout SDK.'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) {
        resolve(window.Razorpay);
      } else {
        sdkPromise = null;
        reject(new Error('Razorpay Checkout failed to initialize.'));
      }
    };
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error('Could not load Razorpay Checkout SDK. Please check your connection.'));
    };
    document.body.appendChild(script);
  });

  return sdkPromise;
}

export async function openRazorpayCheckout({
  order,
  name = 'Hostelzzz',
  description = '',
  prefill = {},
  onVerify,
  onFailure,
  onDismiss,
}) {
  const Razorpay = await loadRazorpaySdk();
  const rzp = new Razorpay({
    key: order.keyId,
    amount: order.amountPaise,
    currency: order.currency || 'INR',
    order_id: order.orderId,
    name,
    description,
    prefill,
    theme: { color: '#06281F' },
    handler: async (response) => {
      await onVerify?.(response);
    },
    modal: {
      ondismiss: () => {
        onDismiss?.();
      },
    },
  });

  rzp.on('payment.failed', (resp) => {
    onFailure?.(resp?.error?.description || 'Payment failed');
  });

  rzp.open();
  return rzp;
}

export async function openRazorpaySubscriptionCheckout({
  keyId,
  razorpaySubscriptionId,
  name = 'Hostelzzz',
  description = 'Per-hostel plan AutoPay',
  prefill = {},
  onVerify,
  onFailure,
  onDismiss,
}) {
  const Razorpay = await loadRazorpaySdk();
  const rzp = new Razorpay({
    key: keyId,
    subscription_id: razorpaySubscriptionId,
    name,
    description,
    prefill,
    theme: { color: '#06281F' },
    handler: async (response) => {
      await onVerify?.(response);
    },
    modal: {
      ondismiss: () => {
        onDismiss?.();
      },
    },
  });

  rzp.on('payment.failed', (resp) => {
    onFailure?.(resp?.error?.description || 'AutoPay authorization failed');
  });

  rzp.open();
  return rzp;
}
