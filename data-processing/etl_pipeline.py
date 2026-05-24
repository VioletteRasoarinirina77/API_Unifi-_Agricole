# data-processing/etl_pipeline.py
import pandas as pd
import numpy as np
from sqlalchemy import create_engine, text
import json
from datetime import datetime
import os

class AgricultureETLPipeline:
    """Pipeline ETL pour les données agricoles"""
    
    def __init__(self, csv_path='../data/agriculture_dataset.csv'):
        self.csv_path = csv_path
        self.df = None
        self.engine = None
        
    def extract(self):
        """Étape 1: Extraction des données"""
        print("📤 EXTRACTION: Chargement du CSV...")
        
        if not os.path.exists(self.csv_path):
            raise FileNotFoundError(f"CSV non trouvé: {self.csv_path}")
        
        self.df = pd.read_csv(self.csv_path)
        print(f"   ✅ {len(self.df)} lignes extraites")
        print(f"   📊 Colonnes: {list(self.df.columns)}")
        return self.df
    
    def transform(self):
        """Étape 2: Transformation des données"""
        print("\n🔄 TRANSFORMATION: Nettoyage et enrichissement...")
        
        # 1. Nettoyage des valeurs manquantes
        initial_rows = len(self.df)
        self.df = self.df.dropna()
        print(f"   ✓ Supprimé {initial_rows - len(self.df)} lignes avec valeurs manquantes")
        
        # 2. Ajouter colonnes calculées
        self.df['rendement_par_ha'] = self.df['rendement_tonne'] / self.df['surface_ha']
        self.df['productivite'] = self.df['rendement_par_ha'] / self.df['temperature']
        print(f"   ✓ Ajouté colonnes: rendement_par_ha, productivite")
        
        # 3. Catégorisation des risques numériques
        risk_mapping = {'Faible': 1, 'Moyen': 2, 'Élevé': 3}
        self.df['risk_score'] = self.df['risque'].map(risk_mapping)
        print(f"   ✓ Ajouté colonne: risk_score")
        
        # 4. Agrégations par région
        self.region_aggregates = self.df.groupby('region').agg({
            'rendement_par_ha': 'mean',
            'risk_score': 'mean',
            'temperature': 'mean',
            'pluie_mm': 'mean',
            'surface_ha': 'sum'
        }).reset_index()
        self.region_aggregates.columns = ['region', 'avg_yield', 'avg_risk', 
                                           'avg_temp', 'avg_rainfall', 'total_surface']
        print(f"   ✓ Agrégations par région: {len(self.region_aggregates)} régions")
        
        # 5. Agrégations par culture
        self.culture_aggregates = self.df.groupby('culture').agg({
            'rendement_par_ha': 'mean',
            'surface_ha': 'sum',
            'region': lambda x: x.mode()[0] if len(x) > 0 else None
        }).reset_index()
        self.culture_aggregates.columns = ['culture', 'avg_yield', 'total_surface', 'best_region']
        print(f"   ✓ Agrégations par culture: {len(self.culture_aggregates)} cultures")
        
        # 6. Agrégations par saison
        self.season_aggregates = self.df.groupby('saison').agg({
            'rendement_par_ha': 'mean',
            'surface_ha': 'sum',
            'temperature': 'mean',
            'pluie_mm': 'mean'
        }).reset_index()
        print(f"   ✓ Agrégations par saison: {len(self.season_aggregates)} saisons")
        
        # 7. Matrice région-culture
        self.region_culture_matrix = pd.crosstab(
            self.df['region'], 
            self.df['culture'],
            values=self.df['rendement_par_ha'],
            aggfunc='mean'
        ).fillna(0)
        print(f"   ✓ Matrice région-culture: {self.region_culture_matrix.shape}")
        
        return {
            'cleaned_data': self.df,
            'region_stats': self.region_aggregates,
            'culture_stats': self.culture_aggregates,
            'season_stats': self.season_aggregates,
            'region_culture_matrix': self.region_culture_matrix
        }
    
    def load(self, output_dir='../data/processed'):
        """Étape 3: Chargement des données transformées"""
        print("\n📥 CHARGEMENT: Sauvegarde des données traitées...")
        
        os.makedirs(output_dir, exist_ok=True)
        
        # Sauvegarder en CSV
        self.region_aggregates.to_csv(f'{output_dir}/region_stats.csv', index=False)
        self.culture_aggregates.to_csv(f'{output_dir}/culture_stats.csv', index=False)
        self.season_aggregates.to_csv(f'{output_dir}/season_stats.csv', index=False)
        self.region_culture_matrix.to_csv(f'{output_dir}/region_culture_matrix.csv')
        self.df.to_csv(f'{output_dir}/cleaned_data.csv', index=False)
        
        print(f"   ✅ Données sauvegardées dans {output_dir}/")
        
        # Générer rapport JSON
        report = self.generate_report()
        with open(f'{output_dir}/etl_report.json', 'w', encoding='utf-8') as f:
            json.dump(report, f, indent=2, ensure_ascii=False)
        
        print(f"   ✅ Rapport ETL généré")
        return report
    
    def generate_report(self):
        """Générer rapport ETL détaillé"""
        return {
            'extraction_date': datetime.now().isoformat(),
            'source_file': self.csv_path,
            'statistics': {
                'total_records': len(self.df),
                'total_regions': self.df['region'].nunique(),
                'total_districts': self.df['district'].nunique(),
                'total_cultures': self.df['culture'].nunique(),
                'total_surface_ha': round(self.df['surface_ha'].sum(), 2),
                'average_yield': round(self.df['rendement_par_ha'].mean(), 2),
            },
            'quality_metrics': {
                'missing_values': self.df.isnull().sum().sum(),
                'duplicates': self.df.duplicated().sum(),
                'outliers_detected': 0  # À implémenter
            },
            'top_performers': {
                'best_region': self.region_aggregates.loc[
                    self.region_aggregates['avg_yield'].idxmax(), 'region'
                ],
                'best_culture': self.culture_aggregates.loc[
                    self.culture_aggregates['avg_yield'].idxmax(), 'culture'
                ],
                'best_season': self.season_aggregates.loc[
                    self.season_aggregates['rendement_par_ha'].idxmax(), 'saison'
                ]
            },
            'risk_distribution': self.df['risque'].value_counts().to_dict()
        }
    
    def run_pipeline(self):
        """Exécuter le pipeline complet"""
        print("\n" + "="*50)
        print("🚀 PIPELINE ETL AGRICULTURE MADAGASCAR")
        print("="*50)
        
        self.extract()
        transformed = self.transform()
        report = self.load()
        
        print("\n" + "="*50)
        print("✅ PIPELINE ETL TERMINÉ")
        print("="*50)
        print(f"\n📊 Résumé:")
        print(f"   • {report['statistics']['total_records']} enregistrements")
        print(f"   • {report['statistics']['total_regions']} régions")
        print(f"   • {report['statistics']['total_cultures']} cultures")
        print(f"   • Rendement moyen: {report['statistics']['average_yield']} t/ha")
        
        return report

# Exécution
if __name__ == "__main__":
    etl = AgricultureETLPipeline()
    etl.run_pipeline()