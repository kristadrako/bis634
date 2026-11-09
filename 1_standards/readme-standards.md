# Studio Exercise 1 – Standards

## Exercise 1 – Analyzing COVID-19 Case Data

Data source: The New York Times, [COVID-19 Data repository](https://github.com/nytimes/covid-19-data) via us-states.csv.

### What are the limitations of the daily case visualization?

<img src="covid_plot.png" alt="Daily new COVID-19 cases" width="800">

Some states might report less on the weekends and catch up with reports on Mondays, which might create larger peaks then. Some sort of average by week might be a better graphing approach.

Early pandemic testing could have undercounted actual cases as tests were likely less readily available.

There is no adjustment for population. For example, larger states will have more cases just due to the fact that their overall population is already greater. A more fair comparison might use cases per a certain amount of people, which would require outside population data.

Even with visually differentiable colors, too many states would clutter the graph. Therefore, I would say that this graphing approach is probably only useful for comparing a couple states as opposed to many.

### How did I identify and verify peak case dates?

Example of inputting state and getting back their peak new COVID-19 peak case dates:

<img src="peak_dates.png" alt="Peak case dates" width="600">

To check that the function returned the correct date, I examined California’s cumulative totals around its reported peak. The total increased from 6,083,283 to 6,311,255 on January 10, 2022, a difference of 227,972 cases. I used assertions to verify that this difference matched new_cases and that it equaled California’s maximum daily increase. Displaying the five largest daily increases also showed January 10 at the top. This verifies the peak in reported cases; reporting delays mean it may not represent the day when the most infections occurred.

### How did I compare peak dates between states?

The function compares each state's peak date and returns which state peaked first, which peaked later, and the number of days between them. If both dates are the same, it returns `(None, None, 0)`.

```python
def cf_peak_dates(stateA, stateB):
    dateA = get_peak_date(stateA)
    dateB = get_peak_date(stateB)

    if dateA == dateB:
        return None, None, 0
    elif dateA < dateB:
        return stateA, stateB, (dateB - dateA).days
    else:
        return stateB, stateA, (dateA - dateB).days
```

Examples:

```python
cf_peak_dates("California", "Texas")
# ("Texas", "California", 7)

cf_peak_dates("Connecticut", "Washington")
# ("Connecticut", "Washington", 8)

cf_peak_dates("California", "Connecticut")
# (None, None, 0)
```

### What patterns appeared in Florida’s reporting?

<img src="fl_dow.png" alt="Florida cases by day of the week" width="600">

Florida has a pretty consistent weekly cycle in its daily case counts. Friday and Tuesday average much higher case counts than the other days, and Sunday averages significantly less than the other days. This is probably due to Florida's reporting schedule as opposed to a real weekly pattern in disease transmission. I would assume that labs and health departments process/submit test results during the week, and results pile up over the weekend when fewer people are working. They probably are released throughout the week with a peak later in the week as results are finalized.

### How did Texas and Florida compare?

<img src="tx_vs_fl.png" alt="Texas and Florida daily case comparison" width="800">

Overlapping Texas and Florida's data allows a comparison of two states with similar populations. Florida has an unusual below-zero dip, which probably decreased Florida's total. I would guess that this is due to someone correcting an error or duplication in previously inputted data. Texas doesn't show this sort of dip, which confirms that this is specific to something that occurred in only Florida's reporting process (as opposed to them sharing a data source or something similar).

With regard to overall comparison of the two states, Florida's weekday/weekend reporting cycle seems to be much more pronounced. This suggests that Florida's reporting workflow is more business day-focused than Texas's. Texas also showed a smaller negative correction, which makes me think that data corrections were not unique to Florida.

### What did Florida’s case count distribution show?

<img src="fl_dist.png" alt="Florida daily case count distribution" width="600">

This graph is not super intuitive to read, and I probably would not make something like it again. However, it shows that the distribution of Florida's daily new case counts is pretty skewed towards zero. Many days fall into the lowest bucket, which represents 0 to ~700 new cases, and then the rest of the days are spread pretty thinly across the remaining bins. This supports the idea that Florida has a reporting cycle that affects daily case count. Florida appears to regularly report much lower case counts on certaind days rather than reporting them as they occur. Something to note is that I also zoomed in on this graph to see the shape a little better, which removes some days with extremely high case counts.

## Exercise 2 – Analyzing Population Data

### What does the dataset contain?

Key fields & attributes:

- id - identifies individual
- demographics - age, household_income_band, eyecolor
- name - first and last name
- last_measurements - weight and temperature

Total number of individual records contained in the dataset: 152,361

### How did I choose the age histogram bins?

<img src="meanages.png" alt="Age statistics" width="400">

<img src="agedist9.png" alt="Age distribution with 9 bins" width="600">

<img src="agedist10.png" alt="Age distribution with 10 bins" width="600">

I like the histogram with 10 bins, because it shows the even age distribution below 70 and the sharp decrease around age 70. With 9 bins, for example, one of the intervals crosses this transition and makes the drop look more gradual than it actually is. The 10-bin graph also is not too cluttered with unnecessary detail.

### What patterns appeared in the age distribution?

Ages are pretty evenly distributed until around age 70, where there is a sharp drop. This is followed by another fairly even distribution at a much lower frequency. The max and min in this distribution do not appear to be outliers, because the minimum(s) represent newborns, and the maximum(s) are not so old as to be unusual (~100).

### How did I choose the weight histogram bins, and what did they show?

<img src="meanweights.png" alt="Weight statistics" width="400">

<img src="weight60.png" alt="Weight distribution with 60 bins" width="600">

I chose 60 bins since it clearly highlights the sharp spike around 68 separately from the weights on either side of it. With fewer bins, this distinction blends into the rest of the data and just looks like one large peak. My interpretation changes because there is clearly an unusually common value there, although the rest of the distribution is much smoother. The distribution also clearly has a long left tail here. The extreme values here are also not necessarily errors because the dataset includes children and adults.

### What relationships and unusual records appeared?

<img src="weightvsage.png" alt="Weight versus age" width="600">

Generally shows weight increasing with age during childhood, then plateauing into a broader range in adulthood.

One point stood out to me at around age 40, weight 20, which is far below other adult records. I filtered for people with ages > 20 and weights < 35, which returned one person: Anthony Freeman, who is 41.3 and had a weight of 21.7. This weight is normal for a child but unusual for an adult. This outlier could reflect a recording error or an unsusual case such as a growth defect or missing limb. However, this plot cannot tell us anything about the cause, so this case would need to be checked before removing, correcting, or leaving it in the dataset.