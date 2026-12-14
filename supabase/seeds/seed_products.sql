-- =========================================================================
-- VETPLATFORM · Seed: Catálogo Completo de Productos y Servicios de la Tienda
-- =========================================================================

DELETE FROM public.products;

INSERT INTO public.products (
  name, description, price, category, species, badge, item_type,
  image_url, images, views_count, is_active, requires_scheduling, duration_minutes
) VALUES

-- ═══════════════════════════════════════════════════════════════════════════
-- PERROS · PRODUCTOS
-- ═══════════════════════════════════════════════════════════════════════════
(
  'Pienso Salmón & Arroz Integral Criadores',
  'Alimento completo hipoalergénico con salmón fresco noruego, rico en ácidos grasos Omega-3 y Omega-6 para un pelaje sedoso y piel protegida. Saco de 12kg.',
  58.90, 'Comida', 'dog', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1589924691995-400dc9ecc119?auto=format&fit=crop&w=800&q=80'],
  342, true, false, NULL
),
(
  'Snacks Dentales con Clorofila y Espirulina (Pack 28u)',
  'Barritas dentales masticables que previenen la formación de sarro, reducen la placa bacteriana y combaten el mal aliento.',
  14.50, 'Comida', 'dog', 'Recomendado', 'product',
  'https://images.unsplash.com/photo-1582798358481-d199fb7347bb?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1582798358481-d199fb7347bb?auto=format&fit=crop&w=800&q=80'],
  215, true, false, NULL
),
(
  'Juguete Mordedor de Caucho Natural Ultra-Resistente',
  'Mordedor de caucho vulcanizado sabor vainilla con cavidad interior rellenable de premios y patés. Ideal para calmar la ansiedad.',
  16.95, 'Juguetes', 'dog', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1576201836106-db1758fd1c97?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1576201836106-db1758fd1c97?auto=format&fit=crop&w=800&q=80'],
  420, true, false, NULL
),
(
  'Arnés Ergonómico Antitirones Reflectante Pro',
  'Arnés acolchado de malla transpirable con doble anilla de sujeción (pecho y espalda) y costuras reflectantes 3M para máxima visibilidad nocturna.',
  29.99, 'Accesorios', 'dog', 'Premium', 'product',
  'https://images.unsplash.com/photo-1601758228041-f3b2795255f1?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1601758228041-f3b2795255f1?auto=format&fit=crop&w=800&q=80'],
  512, true, false, NULL
),
(
  'Correa de Adiestramiento Multiposición 3 Metros',
  'Correa resistente de nylon trenzado con mosquetones de acero inoxidable giratorios 360°. Ajustable en 3 longitudes.',
  19.50, 'Accesorios', 'dog', NULL, 'product',
  'https://images.unsplash.com/photo-1535294435445-d7249524ef2e?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1535294435445-d7249524ef2e?auto=format&fit=crop&w=800&q=80'],
  178, true, false, NULL
),
(
  'Champú Hipoalergénico de Avena y Aloe Vera',
  'Fórmula dermatológica libre de sulfatos y parabenos formulada para perros con dermatitis, picores o piel sensible (500ml).',
  18.20, 'Higiene', 'dog', 'Plan Vital', 'product',
  'https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=800&q=80'],
  290, true, false, NULL
),
(
  'Cama Ortopédica Viscoelástica Memory Foam',
  'Cama ergonómica con espuma viscoelástica que alivia la presión articular en perros senior o con displasia. Funda lavable hidrófuga.',
  64.99, 'Accesorios', 'dog', 'Premium', 'product',
  'https://images.unsplash.com/photo-1591946614720-90a587da4a36?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1591946614720-90a587da4a36?auto=format&fit=crop&w=800&q=80'],
  630, true, false, NULL
),
(
  'Chubasquero Impermeable Reflectante con Forro Polar',
  'Abrigo técnico cortavientos impermeable con cuello alto ajustable y banda elástica para las patas traseras.',
  24.95, 'Moda', 'dog', 'Oferta', 'product',
  'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=800&q=80'],
  188, true, false, NULL
),

-- ═══════════════════════════════════════════════════════════════════════════
-- GATOS · PRODUCTOS
-- ═══════════════════════════════════════════════════════════════════════════
(
  'Arena Aglomerante de Bentonita & Carbón Activo (12kg)',
  'Control absoluto de olores durante 30 días con fórmula 99.9% libre de polvo que cuida las vías respiratorias felinas.',
  21.90, 'Higiene', 'cat', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1545249390-6bdfa286032f?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1545249390-6bdfa286032f?auto=format&fit=crop&w=800&q=80'],
  560, true, false, NULL
),
(
  'Torre Rascador Multinivel con Hamaca y Sisal (145cm)',
  'Estructura robusta de madera revestida de felpa ultrasuave con postes reforzados de sisal natural y cueva refugio.',
  69.90, 'Juguetes', 'cat', 'Premium', 'product',
  'https://images.unsplash.com/photo-1548802673-380ab8ebc7b7?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1548802673-380ab8ebc7b7?auto=format&fit=crop&w=800&q=80'],
  410, true, false, NULL
),
(
  'Comida Húmeda Gourmet Salmón y Gambas (Pack 12x85g)',
  'Paté húmedo sin cereales con trozos reales de pescado fresco y caldo aromático, rico en taurina y humedad para la salud renal.',
  17.80, 'Comida', 'cat', 'Nuevo', 'product',
  'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=800&q=80'],
  315, true, false, NULL
),
(
  'Fuente de Agua Automática Inox Silenciosa (3L)',
  'Bebedero de acero inoxidable 304 con bomba ultrasilenciosa (<20dB) y sistema de filtrado cuádruple de carbón activo.',
  38.50, 'Accesorios', 'cat', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1563865436874-9aef32095fad?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1563865436874-9aef32095fad?auto=format&fit=crop&w=800&q=80'],
  780, true, false, NULL
),
(
  'Caña Telescópica con Plumas Naturales y Catnip',
  'Varita flexible extensible hasta 90cm con colgantes intercambiables para estimular el instinto cazador felino.',
  9.99, 'Juguetes', 'cat', 'Oferta', 'product',
  'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80'],
  245, true, false, NULL
),
(
  'Cepillo Deslanador Profesional Anti-Muda',
  'Peine de cerdas de acero curvadas con botón expulsor de pelo para reducir la muda hasta un 90% y prevenir bolas de pelo.',
  15.50, 'Higiene', 'cat', 'Recomendado', 'product',
  'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=800&q=80'],
  360, true, false, NULL
),

-- ═══════════════════════════════════════════════════════════════════════════
-- ROEDORES & CONEJOS · PRODUCTOS
-- ═══════════════════════════════════════════════════════════════════════════
(
  'Heno Verde de Montaña con Manzanilla & Diente de León (2kg)',
  'Heno aromático de corte largo secado al sol, alto en fibra bruta para un correcto desgaste dental y tránsito digestivo óptimo.',
  11.50, 'Comida', 'rabbit', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80'],
  195, true, false, NULL
),
(
  'Túnel Plegable de 3 Vías Crujiente para Conejos',
  'Túnel de poliéster resistente con mirilla superior y papel crujiente integrado que despierta la curiosidad de conejos y cobayas.',
  13.90, 'Juguetes', 'rabbit', NULL, 'product',
  'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?auto=format&fit=crop&w=800&q=80'],
  140, true, false, NULL
),
(
  'Pellets Extrusionados Completos para Conejos Adultos (3kg)',
  'Alimento homogéneo monocomponente que evita la selección de comida, sin azúcares añadidos ni granos de cereal enteros.',
  16.80, 'Comida', 'rabbit', 'Plan Vital', 'product',
  'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?auto=format&fit=crop&w=800&q=80'],
  165, true, false, NULL
),

-- ═══════════════════════════════════════════════════════════════════════════
-- AVES · PRODUCTOS
-- ═══════════════════════════════════════════════════════════════════════════
(
  'Mixtura Premium de Semillas Seleccionadas con Fruta (1kg)',
  'Mezcla limpia y equilibrada de alpiste, mijo rojo, linaza y trocitos de manzana deshidratada para canarios y periquitos.',
  8.95, 'Comida', 'bird', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1516205651411-aef33a44f7c2?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1516205651411-aef33a44f7c2?auto=format&fit=crop&w=800&q=80'],
  128, true, false, NULL
),
(
  'Parque de Juegos de Madera Natural para Aves',
  'Área de descanso y ejercicio con escaleras, columpios y cascabeles no tóxicos para periquitos, ninfas y agapornis.',
  18.50, 'Juguetes', 'bird', 'Nuevo', 'product',
  'https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?auto=format&fit=crop&w=800&q=80'],
  110, true, false, NULL
),

-- ═══════════════════════════════════════════════════════════════════════════
-- UNIVERSALES / OTRAS ESPECIES · PRODUCTOS
-- ═══════════════════════════════════════════════════════════════════════════
(
  'Transportadora Homologada IATA con Cierre de Seguridad',
  'Caja de transporte de alta resistencia para viajes en coche, tren o avión. Rejillas de ventilación metálicas y comedero colgante.',
  48.00, 'Accesorios', 'other', 'Premium', 'product',
  'https://images.unsplash.com/photo-1541599540903-216a46ca1dc0?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1541599540903-216a46ca1dc0?auto=format&fit=crop&w=800&q=80'],
  325, true, false, NULL
),
(
  'Cortaúñas Ergonómico con Luz LED y Tope de Seguridad',
  'Herramienta de corte con cuchilla de acero japonés y luz LED integrada que ilumina la vena para cortes seguros sin sangrado.',
  14.90, 'Higiene', 'dog', 'Top Ventas', 'product',
  'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=800&q=80'],
  410, true, false, NULL
),
(
  'Toallitas Limpiadoras con Clorhexidina (Bote 100u)',
  'Toallitas húmedas antisépticas para higiene rápida de patas tras paseos, pliegues faciales, orejas y zona perianal.',
  10.50, 'Higiene', 'dog', 'Recomendado', 'product',
  'https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1583947215259-38e31be8751f?auto=format&fit=crop&w=800&q=80'],
  298, true, false, NULL
),

-- ═══════════════════════════════════════════════════════════════════════════
-- SERVICIOS DESTACADOS DE LA TIENDA (item_type = 'service')
-- ═══════════════════════════════════════════════════════════════════════════
(
  'Sesión de Peluquería Canina y Spa Completo',
  'Baño con cosmética natural dermatológica, corte de raza a tijera o máquina, deslanado, vaciado de glándulas y corte de uñas.',
  45.00, 'Peluquería', 'dog', 'Top Ventas', 'service',
  'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=800&q=80'],
  540, true, true, 60
),
(
  'Baño Deslanador y Arreglo Higiénico Felino',
  'Tratamiento especializado anti-estrés para gatos con eliminación de nudos, cepillado intensivo y corte higiénico.',
  38.00, 'Peluquería', 'cat', 'Recomendado', 'service',
  'https://images.unsplash.com/photo-1548802673-380ab8ebc7b7?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1548802673-380ab8ebc7b7?auto=format&fit=crop&w=800&q=80'],
  290, true, true, 45
),
(
  'Sesión de Adiestramiento Canino y Educación en Positivo',
  'Sesión individual con educador canino acreditado para resolución de tirones de correa, socialización o pautas de cachorro.',
  50.00, 'Educación', 'dog', 'Premium', 'service',
  'https://images.unsplash.com/photo-1601758228041-f3b2795255f1?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1601758228041-f3b2795255f1?auto=format&fit=crop&w=800&q=80'],
  430, true, true, 60
),
(
  'Paseo Canino Diario Personalizado (Bono 5 Paseos)',
  'Paseos individuales de 45 minutos adaptados a las necesidades energéticas de tu perro con reporte fotográfico y mapa GPS.',
  60.00, 'Cuidado', 'dog', 'Top Ventas', 'service',
  'https://images.unsplash.com/photo-1535294435445-d7249524ef2e?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1535294435445-d7249524ef2e?auto=format&fit=crop&w=800&q=80'],
  380, true, true, 45
),
(
  'Cuidado a Domicilio para Gatos y Mascotas Pequeñas',
  'Visita a tu hogar durante vacaciones para alimentación, limpieza de arenero/jaula, medicación y tiempo de juego cariñoso.',
  22.00, 'Cuidado', 'cat', 'Nuevo', 'service',
  'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80',
  ARRAY['https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=800&q=80'],
  210, true, true, 30
);
