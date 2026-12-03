"use client";

import { useRef } from "react";
import { QRCodeSVG } from "qrcode.react";

/** Opens the public seal check on a phone. `path` carries only the seal id and the audit id, never the license key. */
export default function SealQr({ path }: { path: string }) {
  const full = useRef<HTMLDialogElement>(null);
  // The check must run on the server that holds this dossier, so the code uses the address the page was opened from.
  const { hostname, origin } = window.location;
  // A phone cannot open the presenter's localhost.
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return <p className="seal-qr muted">Open the public URL for the QR code.</p>;
  }
  return (
    <figure className="seal-qr">
      <QRCodeSVG value={origin + path} size={176} marginSize={2} title="Scan to check this seal" />
      <figcaption>Scan to check this seal</figcaption>
      <button className="link" onClick={() => full.current?.showModal()}>
        Show full screen
      </button>
      <dialog ref={full} className="qr-full" onClick={() => full.current?.close()} aria-label="QR code to check this seal">
        <QRCodeSVG value={origin + path} marginSize={2} title="Scan to check this seal" />
        <p>Scan to check this seal</p>
      </dialog>
    </figure>
  );
}
