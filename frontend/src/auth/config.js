import { InMemoryWebStorage, WebStorageStateStore } from "oidc-client-ts";

const {
  VITE_COGNITO_AUTHORITY: authority = "",
  VITE_COGNITO_CLIENT_ID: clientId = "",
  VITE_COGNITO_DOMAIN: cognitoDomain = "",
} = import.meta.env;

// Tokens stay in memory only, never localStorage/sessionStorage, so a script
// injected into the page can't read them from storage. A reload means a quick
// redirect through the Cognito login, which remembers the session.
export const oidcConfig = {
  authority,
  client_id: clientId,
  redirect_uri: window.location.origin,
  response_type: "code",
  scope: "openid email phone",
  userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
  onSigninCallback: () => window.history.replaceState({}, document.title, window.location.pathname),
};

// Cognito has no OIDC end_session endpoint, so log out through its own /logout.
export const cognitoLogoutUrl = () => {
  const params = new URLSearchParams({ client_id: clientId, logout_uri: window.location.origin });
  return `${cognitoDomain}/logout?${params}`;
};
