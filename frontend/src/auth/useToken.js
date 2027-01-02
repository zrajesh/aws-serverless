import { useAuth } from "react-oidc-context";

export const useToken = () => {
  const { user } = useAuth();
  const { access_token: token = "" } = user ?? {};
  return token;
};
