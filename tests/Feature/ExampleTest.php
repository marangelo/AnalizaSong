<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    public function test_el_analizador_es_publico_y_es_la_pagina_principal()
    {
        $this->get(route('home'))
            ->assertOk()
            ->assertInertia(fn (Assert $pagina) => $pagina->component('analizador'));
    }
}
