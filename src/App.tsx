import { useCallback, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api";
import type { User } from "./types";
import Login from "./pages/Login";
import Painel from "./pages/Painel";
import Splash from "./Splash";

const USER_KEY = "transp_user";
const THEME_KEY = "transp_theme";

export type Theme = "dark" | "light";

function loadUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    /* ignore */
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export default function App() {
  const [user, setUser] = useState<User | null>(loadUser());
  const [booting, setBooting] = useState(true);
  const [splash, setSplash] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const toggleTheme = useCallback(
    () => setTheme((t) => (t === "dark" ? "light" : "dark")),
    []
  );

  useEffect(() => {
    api
      .status()
      .then((s) => setNeedsSetup(s.needsSetup))
      .catch(() => undefined)
      .finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      localStorage.removeItem(USER_KEY);
    };
    window.addEventListener("auth-expired", onExpired);
    return () => window.removeEventListener("auth-expired", onExpired);
  }, []);

  const handleAuth = useCallback((token: string, user: User) => {
    setToken(token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setUser(user);
  }, []);

  const handleLogout = useCallback(() => {
    // invalida a sessão no servidor (além de limpar o token local)
    void api.logout();
    setToken(null);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  if (splash) {
    return <Splash theme={theme} onDone={() => setSplash(false)} />;
  }

  if (booting) {
    return (
      <div className="splash splash-static">
        <img
          className="splash-static-logo"
          src={theme === "dark" ? "/logo-dark.png" : "/logo-light.png"}
          alt="Dodô Transportes"
        />
        <p className="muted">Carregando…</p>
      </div>
    );
  }

  if (!user) {
    return <Login needsSetup={needsSetup} theme={theme} onToggleTheme={toggleTheme} onAuth={handleAuth} />;
  }

  return <Painel user={user} theme={theme} onToggleTheme={toggleTheme} onLogout={handleLogout} />;
}

export function hasToken() {
  return !!getToken();
}