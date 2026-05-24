# data-processing/batch_processor.py
import pandas as pd
import numpy as np
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor
import multiprocessing as mp
from datetime import datetime
import json

class BatchProcessor:
    """Traitement par lots des données agricoles"""
    
    def __init__(self, num_workers=None):
        self.num_workers = num_workers or mp.cpu_count()
        print(f"🚀 BatchProcessor avec {self.num_workers} workers")
    
    def process_predictions_batch(self, predictions_data):
        """Traiter un lot de prédictions en parallèle"""
        
        def process_single(pred):
            # Simuler le traitement
            return {
                'id': pred.get('id'),
                'processed': True,
                'timestamp': datetime.now().isoformat()
            }
        
        with ThreadPoolExecutor(max_workers=self.num_workers) as executor:
            results = list(executor.map(process_single, predictions_data))
        
        return results
    
    def aggregate_daily_stats(self, df, date_column='date'):
        """Agréger les statistiques quotidiennes"""
        
        if date_column not in df.columns:
            df['date'] = pd.date_range(
                start='2024-01-01', 
                periods=len(df), 
                freq='D'
            )
            date_column = 'date'
        
        daily_stats = df.groupby(pd.Grouper(key=date_column, freq='D')).agg({
            'rendement_par_ha': 'mean',
            'surface_ha': 'sum',
            'temperature': 'mean',
            'pluie_mm': 'mean'
        })
        
        # Moyennes mobiles
        daily_stats['yield_ma7'] = daily_stats['rendement_par_ha'].rolling(7).mean()
        daily_stats['yield_ma30'] = daily_stats['rendement_par_ha'].rolling(30).mean()
        
        return daily_stats
    
    def generate_weekly_report(self, df):
        """Générer rapport hebdomadaire"""
        
        if 'date' not in df.columns:
            df['date'] = pd.date_range(start='2024-01-01', periods=len(df), freq='D')
        
        df['week'] = df['date'].dt.isocalendar().week
        df['year'] = df['date'].dt.year
        
        weekly_stats = df.groupby(['year', 'week']).agg({
            'rendement_par_ha': ['mean', 'std', 'min', 'max'],
            'surface_ha': 'sum',
            'risque': lambda x: x.mode()[0] if len(x) > 0 else None
        })
        
        return weekly_stats

# Exemple d'utilisation
if __name__ == "__main__":
    processor = BatchProcessor()
    
    # Simuler des données de test
    test_data = [{'id': i, 'region': 'Test'} for i in range(100)]
    results = processor.process_predictions_batch(test_data)
    print(f"Traité {len(results)} prédictions")