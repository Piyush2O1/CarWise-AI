import { Link } from "react-router-dom";

export default function SignInHint() {
  if (localStorage.getItem("token")) return null;

  return (
    <p className="sign-in-hint">
      <Link to="/login">Sign in</Link> to analyze your PDF.
    </p>
  );
}
