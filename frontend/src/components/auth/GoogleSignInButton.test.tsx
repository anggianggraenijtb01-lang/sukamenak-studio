import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GoogleSignInButton, googleClientId } from './GoogleSignInButton';

afterEach(() => {
  vi.unstubAllEnvs();
  delete window.google;
});

const installGis = () => {
  const initialize = vi.fn();
  const renderButton = vi.fn();
  window.google = { accounts: { id: { initialize, renderButton } } };
  return { initialize, renderButton };
};

describe('GoogleSignInButton', () => {
  it('renders nothing when no client id is configured', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
    const { container } = render(<GoogleSignInButton onCredential={vi.fn()} />);
    expect(container.childElementCount).toBe(0);
    expect(googleClientId()).toBeUndefined();
  });

  it('renders the Google button with the configured client id', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'client-123.apps.googleusercontent.com');
    const gis = installGis();
    render(<GoogleSignInButton onCredential={vi.fn()} />);

    expect(screen.getByTestId('google-signin')).toBeTruthy();
    expect(gis.initialize).toHaveBeenCalledWith(
      expect.objectContaining({
        client_id: 'client-123.apps.googleusercontent.com',
        // Without these the iframe handshake stalls on accounts.google.com/gsi/transform in Chrome.
        use_fedcm_for_button: true,
        itp_support: true,
      }),
    );
    expect(gis.renderButton).toHaveBeenCalledTimes(1);
  });

  it('forwards the credential Google hands back', () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'client-123.apps.googleusercontent.com');
    const gis = installGis();
    const onCredential = vi.fn();
    render(<GoogleSignInButton onCredential={onCredential} />);

    const { callback } = gis.initialize.mock.calls[0]?.[0] as unknown as { callback: (r: { credential?: string }) => void };
    callback({ credential: 'id-token-value' });
    expect(onCredential).toHaveBeenCalledWith('id-token-value');

    // A response without a credential (user closed the popup) must not call the server.
    callback({});
    expect(onCredential).toHaveBeenCalledTimes(1);
  });
});
