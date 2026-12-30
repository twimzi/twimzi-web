type JsonLdProps = {
  data: Record<string, unknown>;
  nonce?: string;
};

export function StructuredData({ data, nonce }: JsonLdProps) {
  return (
    <script
      nonce={nonce}
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}