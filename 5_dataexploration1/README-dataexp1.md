Data exploration 1

The dataset has 768 rows and nine columns, including:
    glucose
    blood pressure
    BMI
    age,
    outcome variable
    
Outcome groups are uneven, with 500 records labeled 0 and 268 labeled 1. One thing that stood out was that some measurements, including glucose, blood pressure, and BMI, have minimum values of zero. These may represent missing measurements, so we would want to understand how they were recorded before analyzing the data. I'd also be interested in how the outcome was defined and the population included in this dataset before doing any analyses.

Something else that stood out was how unevenly the zero values are distributed across measurements. Insulin is recorded as zero for 374 of the 768 records, compared with only five records for glucose. If these zeros represent missing measurements, I wonder if insulin was measured only for certain participants, and simply removing those rows could change which participants are represented in the analysis.