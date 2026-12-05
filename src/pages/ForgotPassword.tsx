
import { useState } from 'react';
import { supabase } from '../supabaseClient';
export default function ForgotPassword() {
const [email, setEmail] = useState('');
const [loading, setLoading] = useState(false);
const [message, setMessage] = useState('');
const [error, setError] = useState('');
const handleReset = async (e: React.FormEvent) => {
e.preventDefault();
setLoading(true);
setMessage('');
setError('');
const { error } = await supabase.auth.resetPasswordForEmail(email, {
  redirectTo: "https://woldedrivingschool.com/reset-password",
});
if (error) {
setError(error.message);
} else {
setMessage('Check your email for the password reset link.');
}
setLoading(false);
};
return (
<div style={{ maxWidth: '400px', margin: '50px auto', padding: '20px' }}>
<h2>Forgot Password</h2>
<form onSubmit={handleReset}>
<div>
<label>Email:</label>
<input
type="email"
value={email}
onChange={(e) => setEmail(e.target.value)}
required
style={{ width: '100%', padding: '8px', margin: '10px 0' }}
/>
</div>
<button type="submit" disabled={loading} style={{ width: '100%', padding: '10px' }}>
{loading ? 'Sending...' : 'Send Reset Link'}
</button>
</form>
{message && <p style={{ color: 'green' }}>{message}</p>}
{error && <p style={{ color: 'red' }}>{error}</p>}
</div>
);
}