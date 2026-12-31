export type Side = "you" | "akshit";

export type Sealed = {
  iv: Uint8Array<ArrayBuffer>;
  data: ArrayBuffer;
  /** What travels between the phones, as text. */
  text: string;
};

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

/**
 * Gives each phone its own key pair and lets it work out the shared key from its own private key
 * and the other one's public key. The private keys never leave their phone.
 *
 * A real messenger adds more on top: checking whose key it is, and changing keys as the chat goes on.
 */
export async function pairPhones(): Promise<Record<Side, CryptoKey>> {
  const curve = { name: "ECDH", namedCurve: "P-256" };
  const [you, akshit] = await Promise.all([
    crypto.subtle.generateKey(curve, false, ["deriveKey"]),
    crypto.subtle.generateKey(curve, false, ["deriveKey"]),
  ]);

  const sharedKey = (own: CryptoKey, theirs: CryptoKey) =>
    crypto.subtle.deriveKey({ name: "ECDH", public: theirs }, own, { name: "AES-GCM", length: 256 }, false, [
      "encrypt",
      "decrypt",
    ]);

  const [yourKey, akshitsKey] = await Promise.all([
    sharedKey(you.privateKey, akshit.publicKey),
    sharedKey(akshit.privateKey, you.publicKey),
  ]);

  return { you: yourKey, akshit: akshitsKey };
}

export async function seal(key: CryptoKey, message: string): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(message));
  return { iv, data, text: toBase64(iv) + toBase64(new Uint8Array(data)) };
}

export async function open(key: CryptoKey, { iv, data }: Sealed): Promise<string> {
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data));
}
