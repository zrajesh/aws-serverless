import { Link } from "react-router-dom";
import { useToken } from "../../auth/useToken.js";
import { createCoffee } from "./api.js";
import { CoffeeForm } from "./CoffeeForm.jsx";
import { useCoffees } from "./useCoffees.js";

const formatPrice = (p) => `$${Number(p).toFixed(2)}`;

export function CoffeeList() {
  const token = useToken();
  const { status, items, nextCursor, error, refreshing, loadingMore, refresh, loadMore } = useCoffees(token);

  const add = async (coffee) => {
    await createCoffee(token, coffee);
    await refresh();
  };

  return (
    <main className="page">
      <section>
        <h2>Add a coffee</h2>
        <CoffeeForm submitLabel="Add" onSubmit={add} />
      </section>

      <section>
        <div className="row spread">
          <h2>Menu {refreshing && <span className="muted small">refreshing…</span>}</h2>
          {status === "ready" && <button className="ghost" onClick={refresh} disabled={refreshing}>Refresh</button>}
        </div>

        {status === "loading" && <p className="muted">Loading menu…</p>}

        {status === "error" && (
          <div className="card">
            <p className="error">Couldn't load the menu: {error.message}</p>
            <button onClick={refresh}>Retry</button>
          </div>
        )}

        {status === "ready" && items.length === 0 && (
          <div className="card empty">
            <p>No coffees yet.</p>
            <p className="muted">Add the first one with the form above.</p>
          </div>
        )}

        {status === "ready" && items.length > 0 && (
          <ul className="list">
            {items.map(({ coffeeid, name, price, available }) => (
              <li key={coffeeid} className="card item">
                <Link to={`/details/${encodeURIComponent(coffeeid)}`}>{name}</Link>
                <span>{formatPrice(price)}</span>
                <span className={available ? "tag ok" : "tag off"}>{available ? "available" : "sold out"}</span>
              </li>
            ))}
          </ul>
        )}

        {status === "ready" && error && <p className="error">{error.message}</p>}
        {nextCursor && (
          <button className="ghost" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? "Loading…" : "Load more"}
          </button>
        )}
      </section>
    </main>
  );
}
