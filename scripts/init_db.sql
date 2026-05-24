-- =====================================================
-- scripts/init_db.sql
-- INITIALISATION DE LA BASE DE DONNÉES POSTGRESQL
-- =====================================================

-- Supprimer les tables existantes (optionnel)
DROP TABLE IF EXISTS analytics_logs CASCADE;
DROP TABLE IF EXISTS predictions CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- =====================================================
-- TABLE: users
-- =====================================================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255),
    region VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE: predictions
-- =====================================================
CREATE TABLE IF NOT EXISTS predictions (
    id SERIAL PRIMARY KEY,
    request_id VARCHAR(100) UNIQUE NOT NULL,
    region VARCHAR(100) NOT NULL,
    district VARCHAR(100),
    culture VARCHAR(100) NOT NULL,
    season VARCHAR(50) NOT NULL,
    surface_ha DECIMAL(10,2) NOT NULL,
    rendement_total DECIMAL(10,2),
    rendement_par_ha DECIMAL(10,2),
    risque VARCHAR(20),
    culture_adaptee BOOLEAN,
    confidence_score DECIMAL(5,2),
    processing_time_ms INTEGER,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE: analytics_logs
-- =====================================================
CREATE TABLE IF NOT EXISTS analytics_logs (
    id SERIAL PRIMARY KEY,
    event_type VARCHAR(100) NOT NULL,
    event_data JSONB,
    region VARCHAR(100),
    culture VARCHAR(100),
    season VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE: region_stats (matérialisé)
-- =====================================================
CREATE TABLE IF NOT EXISTS region_stats (
    id SERIAL PRIMARY KEY,
    region VARCHAR(100) UNIQUE NOT NULL,
    total_predictions INTEGER DEFAULT 0,
    avg_yield DECIMAL(10,2),
    avg_risk_score DECIMAL(5,2),
    most_common_culture VARCHAR(100),
    total_surface_ha DECIMAL(12,2),
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- TABLE: daily_aggregates
-- =====================================================
CREATE TABLE IF NOT EXISTS daily_aggregates (
    id SERIAL PRIMARY KEY,
    date DATE UNIQUE NOT NULL,
    total_predictions INTEGER DEFAULT 0,
    avg_yield_all DECIMAL(10,2),
    risk_distribution JSONB,
    top_region VARCHAR(100),
    top_culture VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- INDEXES
-- =====================================================
CREATE INDEX idx_predictions_region ON predictions(region);
CREATE INDEX idx_predictions_culture ON predictions(culture);
CREATE INDEX idx_predictions_season ON predictions(season);
CREATE INDEX idx_predictions_created ON predictions(created_at);
CREATE INDEX idx_predictions_risk ON predictions(risque);

CREATE INDEX idx_analytics_type ON analytics_logs(event_type);
CREATE INDEX idx_analytics_created ON analytics_logs(created_at);
CREATE INDEX idx_analytics_region ON analytics_logs(region);

CREATE INDEX idx_region_stats_region ON region_stats(region);
CREATE INDEX idx_daily_aggregates_date ON daily_aggregates(date);

-- =====================================================
-- VUES (Vues matérialisées pour analytics)
-- =====================================================

-- Vue: statistiques par région
CREATE OR REPLACE VIEW v_region_statistics AS
SELECT 
    region,
    COUNT(*) as total_predictions,
    AVG(rendement_par_ha) as avg_yield,
    MODE() WITHIN GROUP (ORDER BY risque) as most_common_risk,
    COUNT(DISTINCT culture) as cultures_count,
    MIN(created_at) as first_prediction,
    MAX(created_at) as last_prediction
FROM predictions
GROUP BY region;

-- Vue: tendances mensuelles
CREATE OR REPLACE VIEW v_monthly_trends AS
SELECT 
    DATE_TRUNC('month', created_at) as month,
    COUNT(*) as total_predictions,
    AVG(rendement_par_ha) as avg_yield,
    COUNT(DISTINCT region) as regions_count,
    COUNT(DISTINCT culture) as cultures_count
FROM predictions
GROUP BY DATE_TRUNC('month', created_at)
ORDER BY month DESC;

-- =====================================================
-- FONCTIONS STOCKÉES
-- =====================================================

-- Fonction: mettre à jour les statistiques régionales
CREATE OR REPLACE FUNCTION update_region_stats()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO region_stats (region, total_predictions, avg_yield, last_updated)
    VALUES (NEW.region, 1, NEW.rendement_par_ha, NOW())
    ON CONFLICT (region) DO UPDATE SET
        total_predictions = region_stats.total_predictions + 1,
        avg_yield = (region_stats.avg_yield * region_stats.total_predictions + NEW.rendement_par_ha) / (region_stats.total_predictions + 1),
        last_updated = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger: mise à jour auto des stats régionales
CREATE TRIGGER trigger_update_region_stats
    AFTER INSERT ON predictions
    FOR EACH ROW
    EXECUTE FUNCTION update_region_stats();

-- =====================================================
-- DONNÉES INITIALES (optionnelles)
-- =====================================================

-- Insertion des régions de base
INSERT INTO region_stats (region, total_predictions, avg_yield, last_updated) VALUES
('Alaotra Mangoro', 0, NULL, NOW()),
('Analamanga', 0, NULL, NOW()),
('Vakinankaratra', 0, NULL, NOW()),
('Boeny', 0, NULL, NOW()),
('Menabe', 0, NULL, NOW()),
('Androy', 0, NULL, NOW()),
('Haute Matsiatra', 0, NULL, NOW()),
('Atsimo Andrefana', 0, NULL, NOW()),
('Sofia', 0, NULL, NOW()),
('Analanjirofo', 0, NULL, NOW())
ON CONFLICT (region) DO NOTHING;

-- =====================================================
-- PERMISSIONS (si nécessaire)
-- =====================================================
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO admin;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO admin;

-- =====================================================
-- FIN DE L'INITIALISATION
-- =====================================================
SELECT 'Base de données initialisée avec succès!' as status;