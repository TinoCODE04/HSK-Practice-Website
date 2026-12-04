CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE TABLE IF NOT EXISTS vocabulary (
 id text PRIMARY KEY, source_number integer UNIQUE NOT NULL, level smallint NOT NULL CHECK(level BETWEEN 1 AND 6),
 word text NOT NULL, pinyin text NOT NULL, pos text NOT NULL DEFAULT '', topic text NOT NULL DEFAULT '',
 search_text text NOT NULL, body jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS vocabulary_level_order ON vocabulary(level,source_number);
CREATE INDEX IF NOT EXISTS vocabulary_search ON vocabulary USING gin(search_text gin_trgm_ops);
CREATE TABLE IF NOT EXISTS grammar (id text PRIMARY KEY,level smallint NOT NULL,title text NOT NULL,search_text text NOT NULL,body jsonb NOT NULL);
CREATE INDEX IF NOT EXISTS grammar_level ON grammar(level);
CREATE TABLE IF NOT EXISTS characters (id text PRIMARY KEY,level smallint NOT NULL,kind text NOT NULL CHECK(kind IN ('read','write')),character text NOT NULL,body jsonb NOT NULL);
CREATE INDEX IF NOT EXISTS characters_level_kind ON characters(level,kind);
CREATE TABLE IF NOT EXISTS exams (level smallint PRIMARY KEY CHECK(level BETWEEN 4 AND 6),body jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS questions (id text PRIMARY KEY,level smallint NOT NULL,type text NOT NULL,body jsonb NOT NULL);
CREATE INDEX IF NOT EXISTS questions_level_type ON questions(level,type);
CREATE TABLE IF NOT EXISTS catalog_sources (id text PRIMARY KEY,body jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS app_metadata (key text PRIMARY KEY,value jsonb NOT NULL);
