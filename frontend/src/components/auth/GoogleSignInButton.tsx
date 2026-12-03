/**
 * "Masuk dengan Google" — renders the official Google Identity Services button.
 *
 * The browser gets an ID token from Google and hands it to the caller; the server verifies it. Renders
 * nothing when `VITE_GOOGLE_CLIENT_ID` is unset, so a deployment without Google configured keeps the
 * password form exactly as it was.
 */
import React, { useEffect, useRef } from 'react';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdentityServices {
  initialize(config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    /** Uses FedCM instead of the iframe/cookie handshake, which hangs at accounts.google.com/gsi/transform. */
    use_fedcm_for_button?: boolean;
    /** Lets the handshake survive Chrome's third-party cookie restrictions. */
    itp_support?: boolean;
  }): void;
  renderButton(element: HTMLElement, options: Record<string, unknown>): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdentityServices } };
  }
}

const SCRIPT_ID = 'google-identity-services';
const SRC = 'https://accounts.google.com/gsi/client';

export const googleClientId = (): string | undefined => {
  const id = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  return id && id.trim() !== '' ? id.trim() : undefined;
};

const loadScript = (onReady: () => void): (() => void) => {
  if (window.google?.accounts?.id) {
    onReady();
    return () => {};
  }
  let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = SRC;
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }
  script.addEventListener('load', onReady);
  return () => script?.removeEventListener('load', onReady);
};

export const GoogleSignInButton: React.FC<{ onCredential: (credential: string) => void }> = ({ onCredential }) => {
  const holder = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  callback.current = onCredential;
  const clientId = googleClientId();

  useEffect(() => {
    if (!clientId || !holder.current) return undefined;
    const element = holder.current;
    const setup = () => {
      const gis = window.google?.accounts?.id;
      if (!gis) return;
      gis.initialize({
        client_id: clientId,
        // Chrome's third-party cookie rules make the default iframe handshake stall on
        // accounts.google.com/gsi/transform, especially inside an in-app browser. FedCM keeps the
        // account chooser on our own origin; itp_support covers browsers without FedCM.
        use_fedcm_for_button: true,
        itp_support: true,
        callback: (response) => {
          if (response.credential) callback.current(response.credential);
        },
      });
      gis.renderButton(element, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        logo_alignment: 'left',
        locale: 'id',
        width: element.clientWidth || 320,
      });
    };
    return loadScript(setup);
  }, [clientId]);

  if (!clientId) return null;

  return (
    <div className="mt-4">
      <div className="flex items-center gap-3 mb-3">
        <span className="h-px flex-1 bg-[#E2E8F0]" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">atau</span>
        <span className="h-px flex-1 bg-[#E2E8F0]" />
      </div>
      <div ref={holder} data-testid="google-signin" className="flex justify-center min-h-[44px]" />
    </div>
  );
};
