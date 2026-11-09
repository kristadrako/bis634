# Studio Exercise 5 – Data Exploration 1: Diabetes Dataset

### What does the dataset contain?

The dataset contains 768 rows and nine columns, including glucose, blood pressure, BMI, age, and an outcome variable. The outcome groups are uneven, with 500 records labeled 0 and 268 labeled 1.

Before analyzing relationships, I would want to understand how the outcome was defined and which population the records represent.

### What stood out during exploration?

Some measurements, including glucose, blood pressure, and BMI, have minimum values of zero. These may represent missing measurements, so I would check how they were recorded before treating them as actual values.

The zeros are also distributed unevenly across measurements. Insulin is recorded as zero in 374 of the 768 records, compared with only five records for glucose. If these zeros indicate missing measurements, insulin may have been measured only for certain participants.

### Why does this matter for analysis?

Simply removing every record with a zero could exclude a large portion of the dataset. If measurements are missing more often for certain participants, this could also change which groups are represented. I would investigate the meaning and pattern of these zeros before deciding how to handle them.