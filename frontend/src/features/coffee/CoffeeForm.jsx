import { useState } from "react";

const EMPTY = { coffeeid: "", name: "", price: "", available: true };

// Used for both create (no initial) and edit (initial item, id locked).
export function CoffeeForm({ initial = EMPTY, submitLabel, onSubmit, onCancel }) {
  const { coffeeid: initialId = "", name: initialName = "", price: initialPrice = "", available: initialAvailable = true } = initial;
  const isEdit = initial !== EMPTY;
  const [coffeeid, setId] = useState(initialId);
  const [name, setName] = useState(initialName);
  const [price, setPrice] = useState(String(initialPrice));
  const [available, setAvailable] = useState(initialAvailable);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const fields = { name: name.trim(), price: Number(price), available };
      await onSubmit(isEdit ? fields : { coffeeid: coffeeid.trim(), ...fields });
      if (!isEdit) {
        setId(""); setName(""); setPrice(""); setAvailable(true);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card form" onSubmit={submit}>
      <label>
        ID
        <input value={coffeeid} onChange={(e) => setId(e.target.value)} disabled={isEdit}
          required pattern="[A-Za-z0-9_\-]{1,64}" placeholder="latte-01" />
      </label>
      <label>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} placeholder="Latte" />
      </label>
      <label>
        Price
        <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} required min="0" step="0.01" />
      </label>
      <label className="check">
        <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} />
        Available
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button type="submit" disabled={saving}>{saving ? "Saving…" : submitLabel}</button>
        {onCancel && <button type="button" className="ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
