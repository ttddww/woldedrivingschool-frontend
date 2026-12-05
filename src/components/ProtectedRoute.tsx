import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

type ProtectedRouteProps = {
  children: React.ReactNode;
};

export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, loading } = useAuth();

  // Wait until authentication has been checked.
  if (loading) {
    return (
      <div className="section container">
        <p>Checking your session...</p>
      </div>
    );
  }

  // Redirect unauthenticated users.
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Allow authenticated users.
  return <>{children}</>;
}


