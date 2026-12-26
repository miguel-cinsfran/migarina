Aquí van los sonidos de la aplicación, en MP3 mono.

Cada evento tiene uno o más archivos numerados, por ejemplo guardado-1.mp3 y
guardado-2.mp3. Con varias variantes, la aplicación elige una al azar y no
repite la misma dos veces seguidas. Los sonidos de la interfaz vienen en dos
temas, `reposteria/` (de fábrica) y `papel/`; en `papel/` los eventos que no
tienen archivo propio usan el de otro, y la tabla dice cuál. La tabla vive en
src/lib/sonido/eventos.ts.

Todos son grabaciones con licencia CC0 (dominio público), recortadas y con el
volumen igualado con ffmpeg:

- guardado-1 y eliminado-1: Freesound 797763, mordida de galleta.
- guardado-2: Freesound 752128, mordida de galleta.
- mascota-1: Freesound 488750, maullido de cerca, grabadora Sony D100 (de 0.94 a 1.55 s).
- mascota-2: Freesound 488750, maullido de cerca, grabadora Sony D100 (de 1.82 a 2.48 s).
- mascota-3: Freesound 488750, maullido de cerca, grabadora Sony D100 (de 2.96 a 3.62 s).
- mascota-4: Freesound 488750, maullido de cerca, grabadora Sony D100 (de 4.90 a 5.58 s).
- mascota-5: Freesound 488750, maullido de cerca, grabadora Sony D100 (de 7.58 a 8.52 s).
- mascota-6: Freesound 488750, maullido de cerca, grabadora Sony D100 (de 8.90 a 9.74 s).
- mascota-7: Freesound 488750, maullido de cerca, grabadora Sony D100 (de 10.90 a 11.82 s).
- mascota-8: Freesound 488750, maullido de cerca, grabadora Sony D100 (de 12.86 a 13.58 s).
- mascota-9: Freesound 214759, maullido con cascabel, micrófono Rode NTG-2 (de 1.46 a 2.38 s).
- mascota-10: Freesound 214759, maullido con cascabel, micrófono Rode NTG-2 (de 5.58 a 6.62 s).
- mascota-11: Freesound 214759, maullido con cascabel, micrófono Rode NTG-2 (de 8.45 a 9.45 s).
- mascota-12: Freesound 214759, maullido con cascabel, micrófono Rode NTG-2 (de 10.72 a 11.68 s).
- mascota-13: Freesound 214759, maullido con cascabel, micrófono Rode NTG-2 (de 14.06 a 14.94 s).
- mascota-14: Freesound 845517, maullido (de 1.17 a 1.98 s).
- mascota-15: Freesound 698633, maullido (de 0.15 a 1.00 s).
- mascota-16: Freesound 412017, maullido corto (de 0.27 a 1.12 s).
- miga-maullido-1: Freesound 440697, gatito de tres semanas, micrófono Sennheiser K6 (de 6.49 a 7.30 s).
- miga-maullido-2: Freesound 756236, maullido de gata joven (de 0.08 a 1.42 s).
- miga-maullido-3: Freesound 756236, maullido de gata joven (de 2.93 a 3.84 s).
- miga-maullido-4: Freesound 756236, maullido de gata joven (de 5.56 a 6.54 s).
- miga-maullido-5: Freesound 686775, maullido de gatito, grabadora Zoom H4n Pro (de 0.09 a 0.95 s).
- miga-maullido-6: Freesound 508686, maullidos agudos (de 0.20 a 0.52 s).
- miga-maullido-7: Freesound 508686, maullidos agudos (de 1.04 a 1.36 s).
- miga-maullido-8: Freesound 200336, trino de gata (de 7.69 a 8.45 s).
- miga-maullido-9: Freesound 200336, trino de gata (de 9.85 a 10.36 s).
- miga-maullido-10: Freesound 626128, gata contenta, micrófono Rode NT1-A (de 11.34 a 11.95 s).
- miga-maullido-11: Freesound 626128, gata contenta, micrófono Rode NT1-A (de 34.24 a 35.00 s).
- miga-saludo-1: Freesound 808411, gata que saluda al jardín, micrófono Sennheiser MD21 y grabadora Zoom F6 (de 10.13 a 12.38 s).
- miga-saludo-2: Freesound 741166, maullido de un gato amistoso (de 6.47 a 8.12 s).
- miga-cosquillas-1: Freesound 626128, gata contenta, micrófono Rode NT1-A (de 1.72 a 2.80 s).
- miga-cosquillas-2: Freesound 626128, gata contenta, micrófono Rode NT1-A (de 28.18 a 29.32 s).
- miga-cosquillas-3: Freesound 626128, gata contenta, micrófono Rode NT1-A (de 33.02 a 34.12 s).
- miga-despierta-1: Freesound 626128, gata contenta, micrófono Rode NT1-A (de 3.82 a 4.82 s).
- miga-despierta-2: Freesound 626128, gata contenta, micrófono Rode NT1-A (de 19.85 a 20.82 s).
- miga-festejo-1: Freesound 756236, maullido de gata joven (de 7.04 a 8.05 s).
- miga-festejo-2: Freesound 488750, maullido de cerca, grabadora Sony D100 (de 0.94 a 2.48 s).
- miga-festejo-3: Freesound 626128, gata contenta, micrófono Rode NT1-A (de 29.50 a 30.45 s).
- miga-ronroneo-1: Freesound 626128, gata contenta, micrófono Rode NT1-A (de 6.46 a 8.02 s).
- miga-ronroneo-2: Freesound 626128, gata contenta, micrófono Rode NT1-A (de 26.95 a 28.05 s).
- miga-ronroneo-3: Freesound 626128, gata contenta, micrófono Rode NT1-A (de 15.00 a 16.28 s).
- miga-ronroneo-4: Freesound 626128, gata contenta, micrófono Rode NT1-A (de 45.12 a 46.32 s).
- miga-dormida-1 y miga-dormida-2: Freesound 752418, gata dormida en la falda, respira y ronca, grabadora Zoom H5 (de 0.10 a 2.10 y de 3.25 a 5.05 s).
- miga-dormida-3, miga-dormida-4, miga-dormida-5 y miga-dormida-6: Freesound 196255, ronquidos de una gata (de 4.20 a 5.15, de 7.60 a 8.72, de 10.90 a 11.60 y de 12.05 a 12.88 s).
- miga-lamer-1: Freesound 451406, lamido de gatito (de 1.43 a 2.55 s).
- miga-lamer-2: Freesound 451406, lamido de gatito (de 4.60 a 5.70 s).
- miga-estornudo-1: Freesound 418158, estornudo de gato, grabadora Zoom H6 (de 2.51 a 2.95 s).
- miga-cascabel-1: Freesound 874633, cascabel de collar, micrófono AKG C414 (de 2.76 a 3.35 s).
- miga-cascabel-2: Freesound 874633, cascabel de collar, micrófono AKG C414 (de 3.68 a 4.25 s).
- miga-canasta-1: Freesound 874633, cascabel de collar, micrófono AKG C414 (de 0.89 a 1.45 s).
- miga-canasta-2: Freesound 874633, cascabel de collar, micrófono AKG C414 (de 1.86 a 2.40 s).
- miga-harina-1: Freesound 537739, bolsa de papel, micrófono Neumann TLM 49 (de 0.44 a 1.44 s).
- miga-harina-2: Freesound 537739, bolsa de papel, micrófono Neumann TLM 49 (de 4.09 a 5.14 s).
- miga-cuchara-1: Freesound 362951, cucharas de madera en cabina de grabación (de 2.47 a 3.42 s).
- miga-cuchara-2: Freesound 42812, cuchara de madera al revolver (de 1.39 a 2.18 s).
- miga-caja-1: Freesound 465451, golpe de caja de cartón (de 3.56 a 3.98 s).
- miga-caja-2: Freesound 815670, uñas sobre cartón (de 0.35 a 1.40 s).
- miga-ovillo-1: Freesound 641383, roce de tela (de 4.50 a 5.30 s).
- miga-olfatear-1: Freesound 67167, olfateo (de 0.21 a 0.95 s).
- miga-olfatear-2: Freesound 67167, olfateo (de 1.43 a 1.80 s).
- miga-galleta-1: Freesound 798675, mordisco (de 1.43 a 2.35 s).
- miga-galleta-2: Freesound 798675, mordisco (de 0.04 a 0.98 s).
- miga-ovillo-2: Freesound 465451, golpe de caja de cartón (de 1.00 a 1.42 s).
- mascota_aviso: Freesound 508686, maullidos agudos (de 0.20 a 1.36 s).
- quitado-1: Kenney Casino Audio, card-slide-1.
- quitado-2: Kenney RPG Audio, cloth1.
- error-1: Kenney Impact Sounds, impactWood_medium_000, dos golpes.
- seccion-1 y seccion-2: Kenney RPG Audio, bookFlip3 y bookFlip2.
- abrir-1 y cancelar-1: Kenney RPG Audio, bookOpen y bookClose.
- pregunta-1: Kenney Impact Sounds, impactPlate_light_000.
- ajuste-1: Kenney Interface Sounds, toggle_002.
- respaldo-1: Kenney Interface Sounds, confirmation_001.

Los paquetes de Kenney están en kenney.nl y Freesound en freesound.org/s/<número>.

La aplicación funciona en silencio si falta algún archivo.

Los sonidos de la interfaz y los objetos de Miga llevan el ataque redondeado y
quedan por debajo de -8 dB de pico, sin limitador: así ninguno suena a golpe.

Tema Repostería

- abrir-1 y abrir-2: Freesound 688707, cuaderno que se abre (de 3.53 a 3.80 y de 1.42 a 1.68 s).
- volver-1 y volver-2: Freesound 495390, tela que pasa, más bajo que los demás a propósito (de 3.98 a 4.50 y de 2.80 a 3.30 s).
- seccion-1: Freesound 742906, espátula de cocina que corta el aire, micrófono Rode NT5 (de 0.14 a 0.54 s).
- seccion-2: Freesound 742905, espátula de cocina que corta el aire, micrófono Rode NT5 (de 0.17 a 0.53 s).
- nuevo-1: Freesound 411462, burbuja (de 0.14 a 0.34 s).
- nuevo-2: Freesound 784918, burbuja (de 0.00 a 0.10 s).
- guardado-1: Freesound 517729, ropa doblada que se apoya (de 0.05 a 0.42 s).
- guardado-2 y guardado-3: Freesound 389799, palmada en una almohada (de 0.57 a 0.92 y de 1.53 a 1.99 s).
- agregado-1: Freesound 166325, gota de agua (de 0.20 a 0.45 s).
- quitado-1 y quitado-2: Freesound 634164, sobrecito de té (de 3.08 a 3.33 y de 2.67 a 3.03 s).
- eliminado-1: Freesound 634164, sobrecito de té que se arruga (de 3.99 a 4.70 s).
- pregunta-1: Freesound 635282, golpecitos suaves en una puerta de madera (de 1.32 a 1.84 s).
- cancelar-1: Freesound 734618, lazo que se suelta (de 7.23 a 7.52 s).
- error-1: Freesound 382642, bolsa de harina que cae en la mesada (de 0.24 a 0.70 s).
- ajuste-1: Freesound 551921, algo que se apoya con cuidado en la madera (de 0.24 a 0.58 s).
- cobro-1: Freesound 729088, bolsita de monedas (de 0.00 a 0.46 s).
- cobro-2: Freesound 729087, bolsita de monedas (de 0.00 a 0.51 s).
- entregado-1: Freesound 444426, sobre que entra en un cajón (de 1.63 a 2.14 s).
- duplicado-1: Freesound 79385, tela que se dobla (de 0.12 a 0.79 s).
- compartido-1: Freesound 432170, soplido (de 7.54 a 7.90 s).
- calculado-1: Freesound 808551, cucharita que revuelve el té (de 1.50 a 1.84 s).
- marcado-1: Freesound 181056, lápiz que marca (de 0.08 a 0.42 s).
- desmarcado-1: Freesound 181052, lápiz que marca (de 0.02 a 0.40 s).
- paso-1 y paso-2: Freesound 868495, chorrito de leche (de 0.00 a 0.28 y de 0.78 a 1.22 s).
- cuenta-1: Freesound 119797, azúcar que cae en la azucarera (de 0.05 a 0.80 s).
- temporizador-1: Freesound 189784, campanilla de cerámica, micrófono Shure SM81 (de 0.76 a 2.35 s).
- terminado-1: Freesound 420096, leche que se sirve (de 0.34 a 1.20 s).
- respaldo-1: Freesound 610895, lata que se cierra (de 0.19 a 0.85 s).
