import ExpoImage from "../expo/ExpoImage.jsx";
export default function ProductCard({ product }) {
  return (
    <article className="rounded-[28px] bg-surface p-4">
      <ExpoImage src={product.image} alt={product.name} />
      <div className="space-y-2 p-3">
        <p className="text-sm capitalize text-ink-secondary">
          {product.type}
          {product.category && ` · ${product.category}`}
        </p>
        <h3 className="text-xl font-semibold">{product.name}</h3>
        <p className="text-ink-secondary">{product.description}</p>
      </div>
    </article>
  );
}
