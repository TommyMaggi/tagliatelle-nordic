"use client";

import { QRCodeSVG } from "qrcode.react";

/** Opens the public seal check on a phone. `path` carries only the seal id and the audit id, never the license key. */
export default function SealQr({ path }: { path: string }) {
  // The check must run on the server that holds this dossier, so the code uses the address the page was opened from.
  const { hostname, origin } = window.location;
  // A phone cannot open the presenter's localhost.
  if (hostname === "localhost" || hostname === "127.0.0.1") return null;
  return (
    <figure className="seal-qr">
      <QRCodeSVG value={origin + path} size={176} marginSize={2} title="Scan to check this seal" />
      <figcaption>Scan to check this seal</figcaption>
    </figure>
  );
}
