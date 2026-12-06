CREATE TABLE IF NOT EXISTS idioms (
 id text PRIMARY KEY,
 term text UNIQUE NOT NULL,
 pinyin text NOT NULL,
 category text NOT NULL,
 sort_order integer NOT NULL,
 search_text text NOT NULL,
 body jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS idioms_order ON idioms(sort_order,id);
CREATE INDEX IF NOT EXISTS idioms_search ON idioms USING gin(search_text gin_trgm_ops);
