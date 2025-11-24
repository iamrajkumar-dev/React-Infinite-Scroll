import { useEffect, useRef, useState } from "react";

interface Recipe {
  id: number;
  name: string;
  cuisine?: string;
  rating?: number;
}

const PAGE_SIZE = 15;

export default function App(): JSX.Element {
  const [items, setItems] = useState<Recipe[]>([]);
  const [skip, setSkip] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isError, setIsError] = useState<string>("");
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [canObserve, setCanObserve] = useState<boolean>(false);
  const sentinelRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    async function loadPage() {
      setIsLoading(true);
      setIsError("");

      try {
        const url = `https://dummyjson.com/recipes?limit=${PAGE_SIZE}&skip=${skip}`;
        const res = await fetch(url, { signal });
        if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);

        const json = await res.json();
        const newItems: Recipe[] = Array.isArray(json.recipes) ? json.recipes : [];

        setItems(prev => {
          const combined = [...prev, ...newItems];
          if (typeof json.total === "number") {
            setHasMore(combined.length < json.total);
          } else {
            setHasMore(newItems.length === PAGE_SIZE);
          }
          return combined;
        });

        if (skip === 0) {
            setCanObserve(true);
        }

      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (err instanceof Error) {
          setIsError(err.message);
        } else {
          setIsError(String(err));
        }
      } finally {
        setIsLoading(false);
      }
    }

    loadPage();

    return () => controller.abort();
  }, [skip]);


  useEffect(() => {
    const sentinel = sentinelRef.current;

    if (!sentinel || isLoading || !hasMore || !canObserve) return;

    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting && !isLoading) {
          setSkip(prev => prev + PAGE_SIZE);
        }
      });
    }, {
      root: null,         
      rootMargin: "20px",
      threshold: 1,
    });

    io.observe(sentinel);

    return () => {
      io.disconnect();
    };
  }, [isLoading, hasMore, canObserve]); 

  const manualLoadMore = () => {
    if (!isLoading && hasMore) setSkip(prev => prev + PAGE_SIZE);
  };

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 16 }}>
      
      <table style={{ width: "100%", borderCollapse: "collapse" }} border={1}>
        <caption style={{ marginBottom: 12, fontWeight: 700 }}>Recipe list</caption>
        <thead>
          <tr>
            <th scope="col">ID</th>
            <th scope="col">Name</th>
            <th scope="col">Cuisine</th>
            <th scope="col">Rating</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 && isLoading && (
            <tr><td colSpan={4} style={{ textAlign: "center" }}>Loading...</td></tr>
          )}

          {items.map(item => (
            <tr key={item.id}>
              <td>{item.id}</td>
              <td>{item.name}</td>
              <td>{item.cuisine ?? "-"}</td>
              <td>{item.rating ?? "-"}</td>
            </tr>
          ))}

          {!isLoading && isError && (
            <tr><td colSpan={4} style={{ textAlign: "center", color: "crimson" }}>Error: {isError}</td></tr>
          )}

          {isLoading && items.length > 0 && (
            <tr><td colSpan={4} style={{ textAlign: "center" }}>Loading more...</td></tr>
          )}

          {!hasMore && items.length > 0 && (
            <tr><td colSpan={4} style={{ textAlign: "center" }}>All items loaded</td></tr>
          )}

          {!isLoading && hasMore && (
            <tr>
              <td colSpan={4} style={{ textAlign: "center" }}>
                <button onClick={manualLoadMore} disabled={isLoading}>Load More</button>
              </td>
            </tr>
          )}
        </tbody>
      </table>
      
      {canObserve && hasMore && (
        <p ref={sentinelRef} style={{ height: 1, marginTop: 8 }}></p>
      )}
    </div>
  );
}