import { useCallback, useEffect, useState } from "react";
import { restaurantApi } from "../services/endpoints";

/**
 * Loads the outlets the signed-in owner manages and keeps a selected outlet in
 * sync, falling back to the first one whenever the list changes.
 */
export function useOwnedOutlets() {
  const [restaurants, setRestaurants] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await restaurantApi.list({ sort: "name" });
      const list = result.restaurants || [];
      setRestaurants(list);
      setSelectedId((current) => {
        const stillExists = list.some((item) => item._id === current);
        return stillExists ? current : list[0]?._id || "";
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const selected = restaurants.find((item) => item._id === selectedId) || null;

  return { restaurants, selected, selectedId, setSelectedId, loading, error, reload: load };
}

export default useOwnedOutlets;
