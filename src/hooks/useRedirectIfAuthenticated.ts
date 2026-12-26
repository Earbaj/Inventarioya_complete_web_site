"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthService } from "@/lib/api/client";

interface UseRedirectIfAuthenticatedOptions {
  blockInitialRender?: boolean;
  skipIfSessionExpired?: boolean;
}

export function useRedirectIfAuthenticated({
  blockInitialRender = false,
  skipIfSessionExpired = false,
}: UseRedirectIfAuthenticatedOptions = {}) {
  const router = useRouter();
  const [isRedirecting, setIsRedirecting] = useState<boolean>(blockInitialRender);

  useEffect(() => {
    const checkAndRedirect = () => {
      if (typeof window === "undefined") return;

      if (skipIfSessionExpired) {
        const params = new URLSearchParams(window.location.search);
        if (params.get("session") === "expired") {
          setIsRedirecting(false);
          return;
        }
      }

      const token = AuthService.getToken();
      const existingUser = AuthService.getCurrentUser();
      if (token && existingUser) {
        setIsRedirecting(true);
        const dest =
          existingUser.role?.toLowerCase() === "superadmin"
            ? "/superadmin"
            : "/dashboard";
        router.replace(dest);
        return;
      }

      setIsRedirecting(false);
    };

    checkAndRedirect();
    window.addEventListener("pageshow", checkAndRedirect);
    return () => {
      window.removeEventListener("pageshow", checkAndRedirect);
    };
  }, [router, skipIfSessionExpired]);

  return { isRedirecting };
}
