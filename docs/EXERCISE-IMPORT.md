# Exercise import (optional)
`scripts/exercise-import/` turns [free-exercise-db](https://github.com/yuhonas/free-exercise-db)
(Unlicense, public domain) into idempotent SQL. It is data only: it never changes existing rows or the schema.

```sh
node scripts/exercise-import/convert.mjs      # regenerates scripts/exercise-import/sql/
```
Then run `scripts/exercise-import/sql/exercises-import.sql` (or the smaller files in `sql/parts/`) once in the
Supabase SQL editor. Running it again adds nothing. Muscle, equipment and family mappings are in
`scripts/exercise-import/mappings.mjs`. The "popular first" list is `src/features/gym/popular.ts`.

The same script writes `src/features/gym/exercise-images.ts` (exercise slug -> free-exercise-db id). The exercise page builds its
movement-picture URLs from it and loads them from the public repo via jsDelivr; nothing is copied.

Exercise data and pictures: free-exercise-db by yuhonas and contributors, released under the Unlicense.
