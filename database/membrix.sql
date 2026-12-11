-- =====================================================================
--  MEMBRIX · SaaS Multi-Tenant de Membresías y Servicios
--  Script de base de datos para MySQL / MariaDB (XAMPP)
--  Importar desde phpMyAdmin:  Importar > Seleccionar archivo > Continuar
-- =====================================================================

SET NAMES utf8mb4;
DROP DATABASE IF EXISTS membrix_db;
CREATE DATABASE membrix_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE membrix_db;

-- ---------------------------------------------------------------------
-- 1. TENANTS (cada negocio registrado en la plataforma)
-- ---------------------------------------------------------------------
CREATE TABLE tenants (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(120) NOT NULL,
  slug            VARCHAR(140) NOT NULL UNIQUE,
  category        VARCHAR(60)  DEFAULT 'Gimnasio',
  description     VARCHAR(500) DEFAULT NULL,
  logo_url        VARCHAR(255) DEFAULT NULL,
  primary_color   VARCHAR(9)   NOT NULL DEFAULT '#4F46E5',
  secondary_color VARCHAR(9)   NOT NULL DEFAULT '#0EA5E9',
  accent_color    VARCHAR(9)   NOT NULL DEFAULT '#F59E0B',
  phone           VARCHAR(30)  DEFAULT NULL,
  email           VARCHAR(120) DEFAULT NULL,
  address         VARCHAR(255) DEFAULT NULL,
  auto_confirm    TINYINT(1)   NOT NULL DEFAULT 1,
  active          TINYINT(1)   NOT NULL DEFAULT 1,
  created_at      TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. USUARIOS (dueños/administradores y clientes, aislados por tenant)
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id     INT NOT NULL,
  role          ENUM('owner','client') NOT NULL DEFAULT 'client',
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(120) NOT NULL,
  phone         VARCHAR(30)  DEFAULT NULL,
  password_hash VARCHAR(255) NOT NULL,
  points        INT NOT NULL DEFAULT 0,
  fcm_token     VARCHAR(255) DEFAULT NULL,
  active        TINYINT(1) NOT NULL DEFAULT 1,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_tenant_email (tenant_id, email),
  CONSTRAINT fk_users_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. HORARIOS DE ATENCIÓN (0 = domingo ... 6 = sábado)
-- ---------------------------------------------------------------------
CREATE TABLE business_hours (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id   INT NOT NULL,
  day_of_week TINYINT NOT NULL,
  open_time   TIME NOT NULL DEFAULT '08:00:00',
  close_time  TIME NOT NULL DEFAULT '20:00:00',
  is_closed   TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_hours (tenant_id, day_of_week),
  CONSTRAINT fk_hours_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. CATÁLOGO DE SERVICIOS
-- ---------------------------------------------------------------------
CREATE TABLE services (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id     INT NOT NULL,
  name          VARCHAR(120) NOT NULL,
  description   VARCHAR(500) DEFAULT NULL,
  duration_min  INT NOT NULL DEFAULT 60,
  price         DECIMAL(10,2) NOT NULL DEFAULT 0,
  points_reward INT NOT NULL DEFAULT 10,
  icon          VARCHAR(40) DEFAULT 'barbell-outline',
  active        TINYINT(1) NOT NULL DEFAULT 1,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_services_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. PERSONAL / EMPLEADOS
-- ---------------------------------------------------------------------
CREATE TABLE staff (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id  INT NOT NULL,
  name       VARCHAR(120) NOT NULL,
  specialty  VARCHAR(120) DEFAULT NULL,
  email      VARCHAR(120) DEFAULT NULL,
  phone      VARCHAR(30)  DEFAULT NULL,
  color      VARCHAR(9)   DEFAULT '#6366F1',
  active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_staff_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE staff_services (
  staff_id   INT NOT NULL,
  service_id INT NOT NULL,
  PRIMARY KEY (staff_id, service_id),
  CONSTRAINT fk_ss_staff   FOREIGN KEY (staff_id)   REFERENCES staff(id)    ON DELETE CASCADE,
  CONSTRAINT fk_ss_service FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 6. PLANES DE MEMBRESÍA
-- ---------------------------------------------------------------------
CREATE TABLE plans (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id        INT NOT NULL,
  name             VARCHAR(120) NOT NULL,
  description      VARCHAR(500) DEFAULT NULL,
  price            DECIMAL(10,2) NOT NULL DEFAULT 0,
  duration_days    INT NOT NULL DEFAULT 30,
  visits_included  INT DEFAULT NULL,          -- NULL = ilimitado
  discount_percent INT NOT NULL DEFAULT 0,    -- descuento en servicios
  points_multiplier DECIMAL(3,1) NOT NULL DEFAULT 1.0,
  benefits         TEXT DEFAULT NULL,         -- un beneficio por línea
  color            VARCHAR(9) DEFAULT '#4F46E5',
  active           TINYINT(1) NOT NULL DEFAULT 1,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_plans_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 7. MEMBRESÍAS ASIGNADAS A CLIENTES
-- ---------------------------------------------------------------------
CREATE TABLE memberships (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id       INT NOT NULL,
  user_id         INT NOT NULL,
  plan_id         INT NOT NULL,
  start_date      DATE NOT NULL,
  end_date        DATE NOT NULL,
  visits_used     INT NOT NULL DEFAULT 0,
  status          ENUM('active','scheduled','expired','cancelled') NOT NULL DEFAULT 'active',
  expiry_notified TINYINT(1) NOT NULL DEFAULT 0,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_memb_user (user_id, status),
  CONSTRAINT fk_memb_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_memb_user   FOREIGN KEY (user_id)   REFERENCES users(id)   ON DELETE CASCADE,
  CONSTRAINT fk_memb_plan   FOREIGN KEY (plan_id)   REFERENCES plans(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 8. PAGOS (altas y renovaciones de membresía)
-- ---------------------------------------------------------------------
CREATE TABLE payments (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id     INT NOT NULL,
  user_id       INT NOT NULL,
  membership_id INT DEFAULT NULL,
  amount        DECIMAL(10,2) NOT NULL,
  concept       VARCHAR(160) NOT NULL,
  method        VARCHAR(30) NOT NULL DEFAULT 'efectivo',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pay_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_pay_user   FOREIGN KEY (user_id)   REFERENCES users(id)   ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 9. CITAS / AGENDA
-- ---------------------------------------------------------------------
CREATE TABLE appointments (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id     INT NOT NULL,
  user_id       INT NOT NULL,
  service_id    INT NOT NULL,
  staff_id      INT DEFAULT NULL,
  start_at      DATETIME NOT NULL,
  end_at        DATETIME NOT NULL,
  status        ENUM('pending','confirmed','in_progress','completed','cancelled','no_show') NOT NULL DEFAULT 'pending',
  price         DECIMAL(10,2) NOT NULL DEFAULT 0,
  notes         VARCHAR(500) DEFAULT NULL,
  reminder_sent TINYINT(1) NOT NULL DEFAULT 0,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_appt_tenant_date (tenant_id, start_at),
  KEY idx_appt_staff (staff_id, start_at),
  CONSTRAINT fk_appt_tenant  FOREIGN KEY (tenant_id)  REFERENCES tenants(id)  ON DELETE CASCADE,
  CONSTRAINT fk_appt_user    FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
  CONSTRAINT fk_appt_service FOREIGN KEY (service_id) REFERENCES services(id),
  CONSTRAINT fk_appt_staff   FOREIGN KEY (staff_id)   REFERENCES staff(id)    ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 10. HISTORIAL DE VISITAS Y PUNTOS
-- ---------------------------------------------------------------------
CREATE TABLE visits (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id      INT NOT NULL,
  user_id        INT NOT NULL,
  appointment_id INT DEFAULT NULL,
  membership_id  INT DEFAULT NULL,
  description    VARCHAR(160) DEFAULT NULL,
  points_earned  INT NOT NULL DEFAULT 0,
  visited_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_visit_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_visit_user   FOREIGN KEY (user_id)   REFERENCES users(id)   ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 11. NOTIFICACIONES Y PROMOCIONES
-- ---------------------------------------------------------------------
CREATE TABLE notifications (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id  INT NOT NULL,
  user_id    INT NOT NULL,
  type       ENUM('confirmation','reminder','promotion','membership','system') NOT NULL DEFAULT 'system',
  title      VARCHAR(160) NOT NULL,
  body       VARCHAR(500) NOT NULL,
  read_at    DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_notif_user (user_id, read_at),
  CONSTRAINT fk_notif_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  CONSTRAINT fk_notif_user   FOREIGN KEY (user_id)   REFERENCES users(id)   ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE promotions (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  tenant_id  INT NOT NULL,
  title      VARCHAR(160) NOT NULL,
  body       VARCHAR(500) NOT NULL,
  sent_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_promo_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- =====================================================================
--  DATOS DE DEMOSTRACIÓN
--  Dueño:   admin@titangym.com   / Admin123*
--  Cliente: cliente@demo.com     / Cliente123*   (negocio: Titan Gym)
--  Dueño 2: admin@zenspa.com     / Admin123*
-- =====================================================================

INSERT INTO tenants (id, name, slug, category, description, primary_color, secondary_color, accent_color, phone, email, address, auto_confirm) VALUES
(1, 'Titan Gym', 'titan-gym', 'Gimnasio', 'Entrenamiento funcional, pesas y clases grupales con los mejores coaches.', '#E11D48', '#0F172A', '#F59E0B', '492 123 4567', 'contacto@titangym.com', 'Av. Hidalgo 120, Centro', 1),
(2, 'Zen Spa & Wellness', 'zen-spa', 'Spa', 'Masajes, faciales y terapias de relajación en un espacio de calma.', '#0D9488', '#134E4A', '#A3E635', '492 765 4321', 'hola@zenspa.com', 'Calle Jardín 45, Col. Las Flores', 0);

INSERT INTO users (id, tenant_id, role, name, email, phone, password_hash, points) VALUES
(1, 1, 'owner',  'Carlos Méndez',   'admin@titangym.com', '4921112233', '$2b$10$TEbu2AHJIdxej5sKtHXdreCtLeyvE5oT/28oOMZm97azTcDxbevjG', 0),
(2, 1, 'client', 'Ana López',       'cliente@demo.com',   '4924445566', '$2b$10$OhkPi3CQGk0P4uZV.87tCe9.8F3ysmGxa0lRHYwbOyqyFwFLCHjRG', 120),
(3, 1, 'client', 'Luis Hernández',  'luis@demo.com',      '4927778899', '$2b$10$OhkPi3CQGk0P4uZV.87tCe9.8F3ysmGxa0lRHYwbOyqyFwFLCHjRG', 40),
(4, 1, 'client', 'María Fernández', 'maria@demo.com',     '4920001122', '$2b$10$OhkPi3CQGk0P4uZV.87tCe9.8F3ysmGxa0lRHYwbOyqyFwFLCHjRG', 0),
(5, 2, 'owner',  'Sofía Ramírez',   'admin@zenspa.com',   '4923334455', '$2b$10$TEbu2AHJIdxej5sKtHXdreCtLeyvE5oT/28oOMZm97azTcDxbevjG', 0),
(6, 2, 'client', 'Ana López',       'cliente@demo.com',   '4924445566', '$2b$10$OhkPi3CQGk0P4uZV.87tCe9.8F3ysmGxa0lRHYwbOyqyFwFLCHjRG', 30);

INSERT INTO business_hours (tenant_id, day_of_week, open_time, close_time, is_closed) VALUES
(1,0,'09:00','14:00',1),(1,1,'06:00','22:00',0),(1,2,'06:00','22:00',0),(1,3,'06:00','22:00',0),
(1,4,'06:00','22:00',0),(1,5,'06:00','21:00',0),(1,6,'08:00','15:00',0),
(2,0,'10:00','15:00',1),(2,1,'10:00','20:00',0),(2,2,'10:00','20:00',0),(2,3,'10:00','20:00',0),
(2,4,'10:00','20:00',0),(2,5,'10:00','20:00',0),(2,6,'10:00','16:00',0);

INSERT INTO services (id, tenant_id, name, description, duration_min, price, points_reward, icon) VALUES
(1, 1, 'Entrenamiento personal', 'Sesión 1 a 1 con coach certificado.', 60, 250.00, 25, 'barbell-outline'),
(2, 1, 'Clase de spinning',      'Clase grupal de alta intensidad.',   45, 90.00,  10, 'bicycle-outline'),
(3, 1, 'Valoración nutricional', 'Medición corporal y plan alimenticio.', 30, 300.00, 20, 'nutrition-outline'),
(4, 1, 'Yoga flow',              'Movilidad, respiración y fuerza.',   60, 110.00, 10, 'body-outline'),
(5, 2, 'Masaje relajante',       'Masaje de cuerpo completo con aceites esenciales.', 60, 650.00, 30, 'leaf-outline'),
(6, 2, 'Facial hidratante',      'Limpieza profunda e hidratación.',   45, 480.00, 20, 'sparkles-outline');

INSERT INTO staff (id, tenant_id, name, specialty, email, phone, color) VALUES
(1, 1, 'Diego Torres',   'Fuerza y acondicionamiento', 'diego@titangym.com', '4920101010', '#E11D48'),
(2, 1, 'Valeria Ruiz',   'Spinning y yoga',            'vale@titangym.com',  '4920202020', '#7C3AED'),
(3, 1, 'Dra. Paula Gil', 'Nutrióloga',                 'paula@titangym.com', '4920303030', '#059669'),
(4, 2, 'Marisol Vega',   'Masoterapeuta',              'marisol@zenspa.com', '4920404040', '#0D9488');

INSERT INTO staff_services (staff_id, service_id) VALUES
(1,1),(2,1),(2,2),(2,4),(3,3),(4,5),(4,6);

INSERT INTO plans (id, tenant_id, name, description, price, duration_days, visits_included, discount_percent, points_multiplier, benefits, color) VALUES
(1, 1, 'Básico',  'Acceso al área de pesas en horario regular.', 499.00, 30, 12, 0, 1.0,  'Acceso área de pesas\n12 visitas al mes\nApp de seguimiento', '#64748B'),
(2, 1, 'Pro',     'Acceso ilimitado + clases grupales.',           799.00, 30, NULL, 10, 1.5, 'Acceso ilimitado\nClases grupales incluidas\n10% de descuento en servicios\nPuntos x1.5', '#E11D48'),
(3, 1, 'Elite Anual', 'Todo incluido durante 12 meses.',          7999.00, 365, NULL, 20, 2.0, 'Acceso ilimitado 24/7\n20% de descuento en servicios\nValoración nutricional trimestral\nPuntos x2', '#F59E0B'),
(4, 2, 'Relax Mensual', 'Un masaje al mes con descuento.',          900.00, 30, 2, 15, 1.0, '2 visitas al mes\n15% de descuento\nTé de cortesía', '#0D9488');

INSERT INTO memberships (id, tenant_id, user_id, plan_id, start_date, end_date, visits_used, status) VALUES
(1, 1, 2, 2, CURDATE() - INTERVAL 10 DAY, CURDATE() + INTERVAL 20 DAY, 6, 'active'),
(2, 1, 3, 1, CURDATE() - INTERVAL 27 DAY, CURDATE() + INTERVAL 3 DAY,  9, 'active'),
(3, 1, 4, 1, CURDATE() - INTERVAL 60 DAY, CURDATE() - INTERVAL 30 DAY, 12, 'expired'),
(4, 2, 6, 4, CURDATE() - INTERVAL 5 DAY,  CURDATE() + INTERVAL 25 DAY, 1, 'active');

INSERT INTO payments (tenant_id, user_id, membership_id, amount, concept) VALUES
(1, 2, 1, 799.00, 'Alta plan Pro'),
(1, 3, 2, 499.00, 'Alta plan Básico'),
(2, 6, 4, 900.00, 'Alta plan Relax Mensual');

INSERT INTO appointments (tenant_id, user_id, service_id, staff_id, start_at, end_at, status, price) VALUES
(1, 2, 1, 1, CONCAT(CURDATE() + INTERVAL 1 DAY, ' 10:00:00'), CONCAT(CURDATE() + INTERVAL 1 DAY, ' 11:00:00'), 'confirmed', 225.00),
(1, 3, 2, 2, CONCAT(CURDATE() + INTERVAL 1 DAY, ' 18:00:00'), CONCAT(CURDATE() + INTERVAL 1 DAY, ' 18:45:00'), 'pending',   90.00),
(1, 2, 4, 2, CONCAT(CURDATE() - INTERVAL 3 DAY, ' 09:00:00'), CONCAT(CURDATE() - INTERVAL 3 DAY, ' 10:00:00'), 'completed', 99.00);

INSERT INTO visits (tenant_id, user_id, appointment_id, membership_id, description, points_earned, visited_at) VALUES
(1, 2, 3, 1, 'Yoga flow', 15, NOW() - INTERVAL 3 DAY),
(1, 2, NULL, 1, 'Acceso área de pesas', 10, NOW() - INTERVAL 5 DAY),
(1, 2, NULL, 1, 'Acceso área de pesas', 10, NOW() - INTERVAL 7 DAY);

INSERT INTO notifications (tenant_id, user_id, type, title, body) VALUES
(1, 2, 'confirmation', 'Cita confirmada', 'Tu Entrenamiento personal fue confirmado para mañana a las 10:00.'),
(1, 2, 'promotion',    '¡2x1 en spinning!', 'Este fin de semana trae a un amigo gratis a tu clase de spinning.');
