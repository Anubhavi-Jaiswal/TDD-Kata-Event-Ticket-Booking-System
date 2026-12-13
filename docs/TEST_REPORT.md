# Test report

Real output from the final verification run on 2026-12-13 against the code at commit `2e13e87`; commits after it change documentation only. Environment: Windows 11, Node v24.22.0, PostgreSQL 17 in Docker. Re-run with the commands in the README. Nothing below is edited except removing terminal colour codes.

| Check | Backend | Frontend |
|---|---|---|
| Tests (`npm run test:coverage`) | 233 passed / 233 (23 files) | 228 passed / 228 (27 files) |
| Line coverage | 99.32% | 98.40% |
| Branch coverage | 96.50% | 95.82% |
| Type check (`npm run typecheck`) | exit 0 | exit 0 |
| ESLint (`npm run lint`) | exit 0 | exit 0 |
| Prettier (`npm run format:check`) | exit 0 | exit 0 |
| Production build (`npm run build`) | exit 0 | exit 0 |

## Other checks done during development

- **Production rehearsal:** `prisma migrate deploy` and the seed ran on an empty PostgreSQL database. The compiled server ran with `NODE_ENV=production`; health and docs answered, CORS allowed a configured origin and refused another, and the admin could log in.
- **Mutation checks:** 14 of 15 frontend mutants were caught; the survivor is equivalent.
- **axe accessibility checks** on every page.
- **Responsive check** at 375, 768 and 1280 px: no horizontal overflow.

## Backend: test summary and coverage
```text
 Test Files  23 passed (23)
      Tests  233 passed (233)
   Duration  51.02s (import 52%, tests 44%, worker 3%, transform 1%)

File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   99.07 |     96.5 |     100 |   99.32 |                   
 src/middleware    |   98.46 |    95.08 |     100 |     100 |                   
  errorHandler.ts  |   92.85 |    94.44 |     100 |     100 | 16                
  validate.ts      |     100 |    93.93 |     100 |     100 | 17,32             
 src/services      |    97.7 |    94.73 |     100 |    97.1 |                   
  auth.service.ts  |   94.73 |       90 |     100 |   93.75 | 32                
  event.service.ts |   97.29 |    92.85 |     100 |   96.42 | 32                
-------------------|---------|----------|---------|---------|-------------------
```

## Frontend: test summary and coverage
```text
 Test Files  27 passed (27)
      Tests  228 passed (228)
   Duration  36.12s (environment 40%, tests 33%, setup 16%, import 8%, worker 2%, transform 1%)

File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   98.12 |    95.82 |    98.4 |    98.4 |                   
 src               |       0 |      100 |       0 |       0 |                   
  App.tsx          |       0 |      100 |       0 |       0 | 8-11              
 src/api           |     100 |    97.43 |     100 |     100 |                   
  client.ts        |     100 |    97.14 |     100 |     100 | 71                
 ...mponents/admin |     100 |    97.91 |     100 |     100 |                   
  EventForm.tsx    |     100 |    97.91 |     100 |     100 | 48                
 ...ponents/events |   95.18 |    93.18 |   95.83 |   95.89 |                   
  ...tSelector.tsx |      75 |       75 |   85.71 |   78.57 | 43,59-60          
 src/components/ui |   96.87 |    95.83 |     100 |   96.61 |                   
  ...irmDialog.tsx |     100 |    85.71 |     100 |     100 | 51                
  Modal.tsx        |   94.59 |       92 |     100 |   94.28 | 65-66             
 src/contexts      |   98.33 |      100 |   96.66 |      98 |                   
  ToastContext.tsx |   96.29 |      100 |   92.85 |   95.45 | 58                
 src/hooks         |    97.5 |    85.71 |   97.36 |   97.36 |                   
  ...dminEvents.ts |    90.9 |       70 |    90.9 |    90.9 | 36-37             
  ...umentTitle.ts |     100 |       50 |     100 |     100 | 8                 
  useEvent.ts      |     100 |    93.33 |     100 |     100 | 27                
  useMyBookings.ts |     100 |       80 |     100 |     100 | 21,42             
 src/pages         |   99.21 |     97.1 |     100 |     100 |                   
  ...boardPage.tsx |     100 |    95.45 |     100 |     100 | 232               
  ...kingsPage.tsx |   97.29 |    94.44 |     100 |     100 | 44                
 src/routes        |   97.22 |    93.75 |     100 |     100 |                   
  guards.tsx       |      95 |    92.85 |     100 |     100 | 58                
 src/utils         |     100 |    98.64 |     100 |     100 |                   
  formatDate.ts    |     100 |    66.66 |     100 |     100 | 27                
-------------------|---------|----------|---------|---------|-------------------
```

## Frontend production build
```text
dist/index.html                                               0.59 kB │ gzip:   0.37 kB
dist/assets/inter-vietnamese-wght-normal-DhWuCktV.woff2      10.30 kB
dist/assets/inter-greek-ext-wght-normal-B3KD7d9_.woff2       11.33 kB
dist/assets/fraunces-vietnamese-wght-normal-C9DpIQ5T.woff2   11.67 kB
dist/assets/inter-cyrillic-wght-normal-2agz58b6.woff2        18.78 kB
dist/assets/inter-greek-wght-normal-Cya7PFu9.woff2           18.90 kB
dist/assets/inter-cyrillic-ext-wght-normal-msQlbvh4.woff2    25.98 kB
dist/assets/fraunces-latin-ext-wght-normal-BEz0SrGU.woff2    33.50 kB
dist/assets/fraunces-latin-wght-normal-rT_7SC_4.woff2        36.44 kB
dist/assets/inter-latin-wght-normal-B-_oQOMI.woff2           48.36 kB
dist/assets/inter-latin-ext-wght-normal-D1UEuuI2.woff2       85.16 kB
dist/assets/index-Cba1R6Qj.css                               32.39 kB │ gzip:   7.01 kB
dist/assets/LoginPage-CNTA_pW7.js                             1.41 kB │ gzip:   0.76 kB
dist/assets/RegisterPage-BqxSloUx.js                          1.59 kB │ gzip:   0.83 kB
dist/assets/auth-Dq7J4t1D.js                                  1.78 kB │ gzip:   0.90 kB
dist/assets/AdminDashboardPage-Cq02iPK4.js                   12.67 kB │ gzip:   4.26 kB
dist/assets/formErrors-cFdy2UAo.js                          119.14 kB │ gzip:  36.58 kB
dist/assets/index-MEhYbuLA.js                               429.73 kB │ gzip: 137.53 kB
✓ built in 1.14s
```
