import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageHero from "../components/PageHero";
import { useAuth } from "../context/AuthContext";
import { ClipLoader } from "react-spinners";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError(null);
    setLoading(true);

    const formData = new FormData(e.currentTarget);

    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");

    try {
      const err = await login(email, password);

      if (err) {
        setError(err);
        return;
      }

      navigate("/dashboard", { replace: true });
    } catch (err) {
      console.error("Login error:", err);
      setError("Unable to log in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageHero
        title="Login"
        subtitle="Access your dashboard, bookings, and payments."
        image="/images/steering-close.jpg"
      />

      <section className="section">
        <div className="container" style={{ maxWidth: 480 }}>
          <form className="form form-card" onSubmit={onSubmit}>
            {error && <div className="alert error">{error}</div>}

            <label>
              Email
              <input type="email" name="email" required />
            </label>

            <label>
              Password
              <input type="password" name="password" required />
            </label>

            <button className="btn btn-gold" type="submit" disabled={loading}>
              {loading ? (
                <>
                  <ClipLoader size={20} />
                  Loading...
                </>
              ) : (
                "Log in"
              )}
            </button>

            <p className="meta">
              New student? <Link to="/register">Create an account</Link>
            </p>
            <p className="meta">
              Forgot your password?{" "}
              <Link to="/forgot-password">Reset your password</Link>
            </p>
          </form>
        </div>
      </section>
    </>
  );
}
