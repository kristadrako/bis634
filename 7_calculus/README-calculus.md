# Studio Exercise 7 – Calculus and Interative Algorithms


# Exercise 1 – SIR Models

## Part 1 – Custom Solver and Baseline Simulation

### Selecting and defending initial conditions

I used an assumed rounded population of 138,000 for New Haven, with 137,999 susceptible people, one infectious person, and no removed individuals at day zero. This includes the index case in the total population. Since the pathogen is novel, I assumed everyone else was susceptible and nobody had previous immunity.

My function uses the explicit Euler method to update S, I, and R together using their values from the previous step. It returns a DataFrame containing time and all three compartments. The model assumes a fixed population, uniform mixing, and constant transmission and removal rates, so this is an illustrative scenario rather than a prediction for New Haven.

### Baseline simulation

With beta = 0.35, gamma = 0.1, and dt = 0.1 days, the infectious population peaked at about 49,395 people on day 52.0. It fell below one infectious person by day 181.5.

<img src="sir_baseline.png" alt="Baseline SIR simulation" width="900">

The infection initially grows slowly because there is only one infectious person. It then spreads more quickly while most people remain susceptible. After the peak, removals exceed new infections and the infectious population declines.

Since the model uses continuous values, falling below one is the cutoff used to represent clearance. It does not mean there is literally a fraction of an infectious person.

## Part 2 – Step-Size Validation and Peak Detection

### How can you determine whether dt is small enough?

I compared four time steps to see whether reducing dt changed the results.

| Time step (days) | Peak day | Peak infectious population |
|---|---:|---:|
| 2.0 | 62.00 | 53,600.89 |
| 0.5 | 54.00 | 50,283.80 |
| 0.1 | 52.00 | 49,394.71 |
| 0.01 | 51.53 | 49,198.75 |

<img src="sir_time_steps.png" alt="Comparison of time steps" width="900">

The larger steps delayed the peak and overestimated its size. The curves became much closer as dt decreased. Compared with dt = 0.01, dt = 0.1 differed by about 0.91% in peak timing and 0.40% in peak size. I chose dt = 0.1 because both differences were below my selected 1% tolerance, while requiring fewer steps.

This supports using dt = 0.1 for the baseline peak measurements, but it does not prove that the solution is exact. The smallest time step is still an approximation.

### What happens if dt is too large?

A large step can move too many people between compartments at once, producing negative populations or other unrealistic behavior. I tested dt = 20 days, and the solver detected a negative compartment and stopped with an error.

I also checked that S + I + R stayed equal to the starting population. However, this check alone would not catch every problem because negative and positive values could still add up to the correct total.

### Automated peak detection

My code uses `idxmax()` to find the row with the largest infectious population, then retrieves the time and population from that row. This gives a peak of approximately 49,395 people on day 52.0 without estimating it from the graph. The time estimate is limited by the step size.

### What is the basic reproduction number?

The baseline reproduction number is beta / gamma = 0.35 / 0.1 = 3.5. In an otherwise susceptible population, this means each infectious person would initially generate about 3.5 secondary infections under the model’s assumptions.

### Why does peak size matter for hospital planning?

Peak size indicates how many people are infectious at the same time. The same total number of infections could happen gradually or within a short period, creating very different demands on hospital beds, staff, and supplies.

The infectious population is not the same as hospital occupancy, though. Estimating that would also require hospitalization rates, delays to admission, and length of stay.

### Why does the peak occur before the susceptible population reaches zero?

Infections increase while new infections exceed removals. At the peak, these rates balance, which happens when S/N is approximately gamma / beta = 0.286.

About 28.6% of the population can therefore still be susceptible when infections start declining. The susceptible population does not need to reach zero; it only needs to become small enough that each infectious person generates fewer than one new infection on average.

## Part 3 – Parameter Uncertainty and Sensitivity Analysis

### Parameter grid

I tested beta values from 0.15 to 0.55 and gamma values from 0.05 to 0.20, giving 63 combinations around the baseline. These are illustrative ranges rather than estimates for a specific pathogen. The gamma range represents average infectious periods of 5–20 days, compared with 10 days at baseline.

Each simulation used dt = 0.1 and ran for 2,000 days to allow time to capture the peak. The code checks whether the maximum occurs at the final time point, which would suggest that a longer simulation is needed. My step-size comparison was for the baseline; with more time, I would repeat it across the parameter grid.

<img src="sir_heatmaps.png" alt="Peak timing and peak size heatmaps" width="1100">

### Where is peak size sensitive to changes in beta?

Increasing beta generally produces a larger, earlier peak. Increasing gamma generally reduces the peak because people leave the infectious compartment more quickly.

The peak-size heatmap shows stronger changes across parts of the low-to-moderate beta range. At higher beta values, the peak still increases, but the changes become less pronounced. Close to the outbreak threshold, a small change can also determine whether infections grow at all.

The timing heatmap needs some care. Where beta × S0/N is no greater than gamma, infections decline from the beginning, so the recorded peak is the initial case on day zero. These cells represent no growing outbreak. Just above the threshold, infections grow slowly and can peak much later.

### Which parameter would an intervention change, and how effective would it need to be?

Masking or social distancing would primarily reduce beta by lowering transmission or effective contacts. They would not directly change gamma in this model.

At the baseline gamma of 0.1, lowering beta generally reduces the peak and delays it. Reducing beta to approximately 0.1 or below from the beginning would prevent initial growth because almost everyone starts susceptible. This is roughly a 71% reduction from beta = 0.35, although that threshold is outside the beta range shown in my heatmaps.

The plots suggest that reducing transmission could give hospitals more preparation time. They cannot tell me exactly how much delay would prevent overload without information about hospital capacity and how infections translate into admissions. These simulations also use constant rates from day zero, so they do not show what would happen if an intervention started later.


# Exercise 2 – In Silico Synergy Optimization

## Part 1 – API Architecture and Query Restrictions

### Does the endpoint follow clean URL and RESTful design principles?

The endpoint uses a GET request with a and b supplied as query parameters. This makes it easy to request a score for a particular dosage pair. However, `/cgi-bin/error_function.py` exposes the server’s implementation and names a function rather than a resource, so it is closer to a remote function call than a resource-based API.

A cleaner resource path could hide the script filename. Query parameters themselves are not a problem, and changing the URL alone would not make the whole service RESTful.

### Why is endpoint standardization important?

Standardized endpoints make it easier to connect different assay platforms without rewriting the request and parsing logic for each one. Consistent parameter names, response formats, and error messages also reduce the chance of sending the wrong input or misinterpreting a result.

### How does the Reduction principle relate to the search strategy?

I treated each new API request as an expensive experimental evaluation. Instead of checking a dense grid, my code estimates which direction improves the result and moves that way. I also limited the number of requests and saved evaluated parameter pairs so later runs could reuse them.

The search made 540 new requests and recorded zero cache hits in this run. Caching therefore did not reduce the requests in this particular run, but the saved results can prevent repeated evaluations when the same points are requested again. This assumes the endpoint is deterministic; real experimental measurements would still need replication.

### Why use a custom User-Agent and delays?

My requests include a custom User-Agent identifying the assignment script. This helps the server recognize the client and supports the endpoint’s request requirements.

I also spaced request starts at least 0.5 seconds apart. Caching, timeouts, and query limits help keep the search from making unnecessary or uncontrolled requests.

## Part 2 – Custom Gradient Descent

### How were the derivatives estimated?

The API returns a disease-burden score without derivatives, so I estimated each derivative using a small change in one parameter while holding the other fixed.

I used a finite-difference step of 0.0001. The code normally checks a slightly larger value, but near the upper boundary it checks a smaller value instead. This keeps derivative evaluations inside the allowed range.

The current score is reused when estimating the two derivatives, so it does not need to be requested again.

### How was the learning rate selected?

I started with a learning rate of 0.1. A large learning rate could move past a narrow minimum, while a very small one could require many more evaluations.

To balance this, I limited the largest proposed coordinate change to 0.1. If a candidate did not provide sufficient improvement, the code halved the trial learning rate and tried again. After an accepted update, it cautiously increased the rate toward the original value.

This makes the step size adaptive rather than assuming that one fixed rate will work everywhere.

### How were dosage bounds handled?

Both parameters must stay between 0 and 1. I used `np.clip()` to project proposed updates back into that interval. The API function also checks the bounds before sending a request.

The stopping check uses a projected gradient, which allows the algorithm to recognize a boundary solution even when the unconstrained gradient is not zero.

### When does the algorithm stop?

The main convergence rule stops when the projected gradient norm falls below 0.0001. The search also stops if updates and improvements become very small, if backtracking cannot find an improving step, or if it reaches an iteration or request limit.

I allowed at most 60 iterations and 160 new requests per starting point, with an overall limit of 800 new requests for the session. These are maximum allowances rather than targets.

Stopping rules matter because continuing to make tiny improvements could use many more evaluations without meaningfully changing the result. However, stopping does not always establish convergence. “No improving step found” means the tested steps failed to improve the score, which can also happen because of finite-difference or numerical limitations.

## Part 3 – Multiple Starts and Minima

### How did the starting points balance coverage and query cost?

I used five starting points: (0.2, 0.2), (0.8, 0.8), (0.2, 0.8), (0.8, 0.2), and (0.5, 0.5). These cover different parts of the domain without evaluating a dense grid.

A single start could settle in one basin and miss a better solution elsewhere. Multiple starts gave me some coverage while keeping the number of searches limited. They still do not guarantee that every basin was explored.

### What did the searches find?

| Starting point | Final a | Final b | Disease burden | New requests |
|---|---:|---:|---:|---:|
| (0.2, 0.2) | 0.215949 | 0.688908 | 1.10000001 | 129 |
| (0.8, 0.8) | 0.216001 | 0.688960 | 1.10000000 | 141 |
| (0.2, 0.8) | 0.215944 | 0.688995 | 1.10000000 | 108 |
| (0.8, 0.2) | 0.712008 | 0.168970 | 1.00000000 | 39 |
| (0.5, 0.5) | 0.215988 | 0.688925 | 1.10000001 | 123 |

Four starts reached approximately the same endpoint near (0.216, 0.689), with a burden of 1.1. Starting from (0.8, 0.2) reached a different endpoint near (0.712, 0.169), with a lower burden of 1.0.

The total was 540 new API requests, below the overall limit of 800.

<img src="optimization_paths.png" alt="Gradient descent paths and disease burden across accepted updates" width="1100">

The left plot shows how the starting points approached the two endpoint regions. Circles mark the starts and stars mark the endpoints. The right plot shows the burden decreasing across accepted updates. Rejected trial steps still used requests but are not shown as accepted updates.

### Which result represents the local versus global minimum?

For the assignment’s stated two-minimum landscape, I identify the endpoint near (0.216, 0.689), with burden 1.1, as the local minimum and the lower endpoint near (0.712, 0.169), with burden 1.0, as the global-minimum candidate.

The second endpoint is the best result my search found. Multiple starts alone do not prove global optimality for an otherwise unknown function.

Three runs stopped because the projected gradient was below tolerance. The runs starting at (0.8, 0.8) and (0.8, 0.2) stopped because no improving step was found. Their scores were very close to the two apparent minimum values, but that stopping message is not the same as passing the gradient tolerance.

### When would a result be good enough to stop searching?

For a real preclinical study, I would define what counts as a meaningful improvement before starting the search. I would then consider whether the benefit is reproducible, whether the dosage is tolerable, and whether nearby dosage pairs perform similarly.

A slightly worse result in a broad, reliable region could be more useful than a narrow minimum that is sensitive to small dosage changes. I would also compare the expected benefit of further searching with the cost of additional experiments.

Finding the lowest simulated burden would not be enough by itself to justify clinical trials. That decision would also need evidence about safety, uncertainty, and whether the result holds in the actual experimental system.