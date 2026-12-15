import { useEffect, useState } from "react";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { WeatherApp } from "@/components/weather/WeatherApp";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { syncPrefsFromAccount } from "@/lib/weather/prefs";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const { user, isPending } = useCurrentUserState();
  const [synced, setSynced] = useState(false);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    syncPrefsFromAccount()
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setSynced(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (isPending) return null;
  if (!user) return <Navigate to="/login" />;
  if (!synced) return null;
  return <WeatherApp />;
}
