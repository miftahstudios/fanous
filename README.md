# Fanous: The Lantern Maze

A maze game from Miftah Studios. Guide Nūr, a small lantern, through the old souk courtyard and gather every date before the four Shadows catch its light.

Play: https://miftahstudios.github.io/fanous/

The maze is an original layout, and nothing in the game is random: the same moves always give the same result.

## Run it locally

    node tools/serve.mjs

Then open http://localhost:3001/.

## Checks

    node play/fanous/tools/validate-maze.mjs    every date can be reached, no dead ends
    node play/fanous/tools/mechanics.mjs        the rules
    node play/fanous/tools/playthrough.mjs      a full night and the score
    node play/fanous/tools/progression.mjs      four nights and the extra lantern
    node play/fanous/tools/selfcheck.mjs        the same moves replay the same way
    node play/fanous/tools/survive.mjs          a bot clears Night 1 with the Shadows live
