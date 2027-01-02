import { useAuth } from "react-oidc-context";
import { cognitoLogoutUrl } from "./config.js";

export function AuthGate({ children }) {
  const auth = useAuth();
  const { isLoading, isAuthenticated, error, user, signinRedirect, removeUser } = auth;

  if (isLoading) return <p className="muted center">Checking sign-in…</p>;

  if (error)
    return (
      <div className="card center">
        <p className="error">Sign-in failed: {error.message}</p>
        <button onClick={() => signinRedirect()}>Try again</button>
      </div>
    );

  if (!isAuthenticated)
    return (
      <div className="card center">
        <h2>Coffee Shop</h2>
        <p className="muted">Sign in to manage the menu.</p>
        <button onClick={() => signinRedirect()}>Sign in</button>
      </div>
    );

  const { profile = {} } = user ?? {};
  const { email = "" } = profile;

  const signOut = async () => {
    await removeUser();
    window.location.assign(cognitoLogoutUrl());
  };

  return (
    <>
      <header className="topbar">
        <span className="brand">☕ Coffee Shop</span>
        <span className="muted">{email}</span>
        <button className="ghost" onClick={signOut}>Sign out</button>
      </header>
      {children}
    </>
  );
}
