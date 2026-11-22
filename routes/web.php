<?php

use Illuminate\Support\Facades\Route;

// Fase 1: el analizador es público y todo el análisis ocurre en el navegador.
Route::inertia('/', 'analizador')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    // Se conserva el nombre 'dashboard' porque Fortify redirige ahí tras
    // iniciar sesión; en la fase 2 será la biblioteca de canciones del usuario.
    Route::redirect('dashboard', '/')->name('dashboard');
});

require __DIR__.'/settings.php';
