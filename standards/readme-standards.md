# bis634 - krista drako - kd875 – standards studio exercise

Exercise 1 

![Daily new COVID-19 cases by state](covid_plot.png)

1b. Visualization of Daily New Cases (above)

Some limitations of this visualization approach:  

Some states might report less on the weekends and catch up with reports on Mondays, which might create larger peaks then. Some sort of average by week might be a better graphing approach.   

Early pandemic testing could have undercounted actual cases as tests were likely less readily available.   

There is no adjustment for population. For example, larger states will have more cases just due to the fact that their overall population is already greater. A more fair comparison might use cases per a certain amount of people, which would require outside population data.  

Even with visually differentiable colors, too many states would clutter the graph. Therefore, I would say that this graphing approach is probably only useful for comparing a couple states as opposed to many.

1c. Identify Peak Case Dates

Example of inputting state and getting back their peak new COVID-19 peak case dates:



![Peak cases in a given state](peak_dates.png)


1d. Compare Peak Dates Between States

Example of inputting two states and getting a comparison telling us which state peaked in cases first and by how many days:

![Peak cases comparison](cf_peaks.png)

And an improved version:

![Peak cases comparison v2](cf_peaks_v2.png)

1e. Data Exploration & Anomaly Analysis

![Avg FL cases by day of week](fl_dow.png)

Florida has a pretty consistent weekly cycle in its daily case counts. Friday and Tuesday average much higher case counts than the other days, and Sunday averages significantly less than the other days. This is probably due to Florida's reporting schedule as opposed to a real weekly pattern in disease transmission. I would assume that labs and health departments process/submit test results during the week, and results pile up over the weekend when fewer people are working. They probably are released throughout the week with a peak later in the week as results are finalized. 

![TX vs FL cases](tx_vs_fl.png)

Overlapping Texas and Florida's data allows a comparison of two states with similar populations. Florida has an unusual below-zero dip, which probably decreased Florida's total. I would guess that this is due to someone correcting an error or duplication in previously inputted data. Texas doesn't show this sort of dip, which confirms that this is specific to something that occurred in only Florida's reporting process (as opposed to them sharing a data source or something similar).

With regard to overall comparison of the two states, Florida's weekday/weekend reporting cycle seems to be much more pronounced. This suggests that Florida's reporting workflow is more business day-focused than Texas's. Texas also showed a smaller negative correction, which makes me think that data corrections were not unique to Florida.

![FL distribution](fl_dist.png)

This graph is not super intuitive to read, and I probably would not make something like it again. However, it shows that the distribution of Florida's daily new case counts is pretty skewed towards zero. Many days fall into the lowest bucket, which represents 0 to ~700 new cases, and then the rest of the days are spread pretty thinly across the remaining bins. This supports the idea that Florida has a reporting cycle that affects daily case count. Florida appears to regularly report much lower case counts on certaind days rather than reporting them as they occur. Something to note is that I also zoomed in on this graph to see the shape a little better, which removes some days with extremely high case counts.

hi