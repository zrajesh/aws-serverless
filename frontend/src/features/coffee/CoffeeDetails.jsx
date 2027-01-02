import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useToken } from "../../auth/useToken.js";
import { deleteCoffee, getCoffee, updateCoffee } from "./api.js";
import { CoffeeForm } from "./CoffeeForm.jsx";

// Keyed on the id so moving between items starts from a fresh loading state.
export function CoffeeDetails() {
  const { id = "" } = useParams();
  return <CoffeeDetailsView key={id} id={id} />;
}

function CoffeeDetailsView({ id }) {
  const token = useToken();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: "loading", item: null, error: null });
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchItem = useCallback(async () => {
    try {
      setState({ status: "ready", item: await getCoffee(token, id), error: null });
    } catch (error) {
      setState({ status: error.status === 404 ? "missing" : "error", item: null, error });
    }
  }, [token, id]);

  useEffect(() => {
    let active = true;
    getCoffee(token, id).then(
      (item) => active && setState({ status: "ready", item, error: null }),
      (error) => active && setState({ status: error.status === 404 ? "missing" : "error", item: null, error }),
    );
    return () => {
      active = false;
    };
  }, [token, id]);

  const retry = () => {
    setState({ status: "loading", item: null, error: null });
    fetchItem();
  };

  const { status, item, error } = state;

  const save = async (patch) => {
    const updated = await updateCoffee(token, id, patch);
    setState({ status: "ready", item: updated, error: null });
    setEditing(false);
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteCoffee(token, id);
      navigate("/");
    } catch (err) {
      setDeleting(false);
      setState((s) => ({ ...s, error: err }));
    }
  };

  return (
    <main className="page">
      <Link to="/">← Back to menu</Link>

      {status === "loading" && <p className="muted">Loading…</p>}
      {status === "missing" && <div className="card empty"><p>That coffee doesn't exist (any more).</p></div>}
      {status === "error" && (
        <div className="card">
          <p className="error">Couldn't load it: {error.message}</p>
          <button onClick={retry}>Retry</button>
        </div>
      )}

      {status === "ready" && !editing && (
        <Details item={item} error={error} deleting={deleting} onEdit={() => setEditing(true)} onDelete={remove} />
      )}
      {status === "ready" && editing && (
        <CoffeeForm initial={item} submitLabel="Save" onSubmit={save} onCancel={() => setEditing(false)} />
      )}
    </main>
  );
}

function Details({ item, error, deleting, onEdit, onDelete }) {
  const { coffeeid, name, price, available } = item;
  return (
    <div className="card">
      <h2>{name}</h2>
      <dl>
        <dt>ID</dt><dd>{coffeeid}</dd>
        <dt>Price</dt><dd>${Number(price).toFixed(2)}</dd>
        <dt>Status</dt><dd>{available ? "Available" : "Sold out"}</dd>
      </dl>
      {error && <p className="error">{error.message}</p>}
      <div className="row">
        <button onClick={onEdit}>Edit</button>
        <button className="danger" onClick={onDelete} disabled={deleting}>{deleting ? "Deleting…" : "Delete"}</button>
      </div>
    </div>
  );
}
