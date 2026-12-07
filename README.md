# Portfolio

[![Deploy](https://github.com/HarunRRayhan/portfolio/actions/workflows/deploy.yml/badge.svg)](https://github.com/HarunRRayhan/portfolio/actions/workflows/deploy.yml)

The portfolio site of Harun R. Rayhan, showcasing skills, experience, and projects.

## Technologies Used

This project utilizes a variety of modern technologies for both the backend and frontend:

- **Backend:** Laravel 11.x
- **Frontend:** React.js
- **Interactivity:** Inertia.js to seamlessly connect the backend and frontend.
- **UI Components:** shadcn/ui for beautifully designed UI components.
- **Email Service:** Resend for reliable email delivery

## Installation Instructions

To set up the project locally, please follow these steps:

1. Clone the repository:
   ```bash
   git clone https://github.com/harunrrayhan/portfolio.git
   cd portfolio
   ```

2. Install the required dependencies using Composer for the backend:
   ```bash
   composer install
   ```

3. Install Node.js dependencies for the frontend:
   ```bash
   npm install
   ```

4. Create a `.env` file and set your environment configurations (you can copy `.env.example`):
   ```bash
   cp .env.example .env
   ```

5. Generate the application key:
   ```bash
   php artisan key:generate
   ```

6. Run your database migrations:
   ```bash
   php artisan migrate
   ```

7. Start the local development server:
   ```bash
   php artisan serve
   ```

8. Access the application by navigating to [http://localhost:8000](http://localhost:8000) in your web browser.

## Local checks

Run the same steps as the PR checks before pushing:

```bash
npm run check          # tests, build, SSR and PHPUnit, in CI order (composer check is the same)
npm run check:quick    # typecheck and PHPUnit only, no build
bash scripts/check.sh --browser   # everything plus the Playwright browser suite
npm run typecheck      # TypeScript only
vendor/bin/pint        # fix PHP formatting (CI runs it with --test)
npm run format         # Prettier on resources/js and tests/browser (CI runs format:check)
git commit             # a pre-commit hook runs Prettier, ESLint and Pint on the staged files
npm run lint           # ESLint: unused imports and variables, hook rules (CI fails on errors)
```

The script needs PHP 8.4 or 8.5. It picks Homebrew's `php@8.5` when the default `php` is another version and stops with a clear message when neither fits.

## Usage

This portfolio showcases Harun R. Rayhan's services as a DevOps Engineer, Cloud Engineer, and AWS Expert, reflecting his expertise and experience in software engineering.

## Deployment

The app deploys via **Railway's native GitHub integration**: every push to `main` triggers a Railway build (using its Railpack builder, no Dockerfile involved) and rollout, with Railway managing TLS and edge routing behind Cloudflare.

A separate GitHub Actions workflow, [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), runs on the same push to `main` (or manual dispatch) to build the frontend assets, sync them to a Cloudflare R2 bucket, and purge the Cloudflare CDN cache. It only handles static assets — the application itself is deployed independently by Railway.

### Infrastructure

- **Production URL**: https://harun.dev
- **Hidden admin panel**: `harun.dev/admin` (not linked in the public UI)
- **Bio landing page**: `harun.dev/bio`
- **Application hosting**: Railway
- **Static assets / CDN**: Cloudflare R2 + Cloudflare CDN
- **DNS/edge**: Cloudflare
- **Triggers**: Push to `main`, or manual workflow dispatch (for the asset sync)

## Publishing a blog post

Before opening the pull request, run `php artisan blog:check <slug>`. It checks the frontmatter, the cover, the closing links and the figure fallbacks.

New posts are cross-posted and announced automatically. The manual steps (Medium import, feed and sitemap submissions, backlinks) are in [`docs/checklists/blog-distribution.md`](docs/checklists/blog-distribution.md).

## Contributing

Contributions are welcome! Please submit a pull request to the `dev` branch for any changes or enhancements.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for more information.
