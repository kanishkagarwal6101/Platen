export function QueueFilters({
  action,
  products,
  values,
  archive,
}: {
  action: string;
  products: { id: string; name: string }[];
  values: {
    q: string;
    stage?: string;
    customer: string;
    product?: string;
    from?: string;
    to?: string;
  };
  archive?: boolean;
}) {
  return (
    <form action={action} method="get" className="grid gap-3 border border-ink/15 bg-surface p-4 md:grid-cols-3">
      <label className="text-sm">
        Search order or customer
        <input
          className="mt-1 h-11 w-full border border-ink/20 px-2"
          name="q"
          defaultValue={values.q}
        />
      </label>
      {archive ? null : (
        <label className="text-sm">
          Stage
          <select
            className="mt-1 h-11 w-full border border-ink/20 px-2"
            name="stage"
            defaultValue={values.stage ?? ""}
          >
            <option value="">All stages</option>
            <option value="quote">Quote</option>
            <option value="order">Order</option>
            <option value="artwork">Artwork</option>
            <option value="proof">Proof</option>
            <option value="production">Production</option>
          </select>
        </label>
      )}
      <label className="text-sm">
        Customer
        <input
          className="mt-1 h-11 w-full border border-ink/20 px-2"
          name="customer"
          defaultValue={values.customer}
        />
      </label>
      <label className="text-sm">
        Product
        <select
          className="mt-1 h-11 w-full border border-ink/20 px-2"
          name="product"
          defaultValue={values.product ?? ""}
        >
          <option value="">All products</option>
          {products.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        From
        <input
          className="mt-1 h-11 w-full border border-ink/20 px-2"
          type="date"
          name="from"
          defaultValue={values.from ?? ""}
        />
      </label>
      <label className="text-sm">
        To
        <input
          className="mt-1 h-11 w-full border border-ink/20 px-2"
          type="date"
          name="to"
          defaultValue={values.to ?? ""}
        />
      </label>
      <button
        type="submit"
        className="inline-flex h-11 items-center justify-center rounded-[3px] bg-accent px-4 text-sm font-medium text-white"
      >
        Apply filters
      </button>
    </form>
  );
}
