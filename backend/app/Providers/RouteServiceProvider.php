<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Foundation\Support\Providers\RouteServiceProvider as ServiceProvider;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;

class RouteServiceProvider extends ServiceProvider
{
    /**
     * The path to the "home" route for your application.
     *
     * Typically, users are redirected here after authentication.
     *
     * @var string
     */
    public const HOME = '/home';

    /**
     * Define your route model bindings, pattern filters, and other route configuration.
     */
    public function boot(): void
    {
        $this->configureRateLimiting();

        $this->routes(function () {
            Route::middleware('api')
                ->prefix('api')
                ->group(base_path('routes/api.php'));

            Route::middleware('web')
                ->group(base_path('routes/web.php'));
        });
    }

    /**
     * Configure the rate limiters for the application.
     * Authenticated CRM sessions issue many parallel requests (dashboard widgets, lists,
     * polling). A single shared 120/min bucket caused legitimate actions (e.g. بدأ التنفيذ)
     * to return 429 after normal browsing. Authenticated users get a dedicated high cap;
     * guests (public scan routes, etc.) stay on a modest per-IP limit.
     */
    protected function configureRateLimiting(): void
    {
        RateLimiter::for('api', function (Request $request) {
            if ($user = $request->user()) {
                return Limit::perMinute(800)->by('user:'.$user->id);
            }

            return Limit::perMinute(120)->by('ip:'.$request->ip());
        });

        RateLimiter::for('finance-write', function (Request $request) {
            $id = optional($request->user())->id ?: $request->ip();

            return Limit::perMinute(40)->by('finance-write:'.$id);
        });
    }
}
