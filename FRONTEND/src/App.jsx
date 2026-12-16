import { useAuth } from "@/hooks/useAuth";

export default function App() {
  const { user, isLoading, login, logout } = useAuth();

  if (isLoading) return <p>Checking session…</p>;

  return user ? (
    <div>
      <p>Logged in as {user.email}</p>
      <button onClick={logout}>Log out</button>
    </div>
  ) : (
    <button onClick={() => login({ email: "asha@example.com", password: "Secret123" })}>
      Log in
    </button>
  );
}