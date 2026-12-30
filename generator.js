const MAX_GENERATION_ATTEMPTS = 3;
let generationBusy = false;

function normalizeForComparison(value) {
    return String(value || '').normalize('NFKC').toLocaleLowerCase().replace(/[\p{P}\p{Z}\s]/gu, '');
}

function generationStatus(message, state = '') {
    const status = document.getElementById('generationStatus');
    status.textContent = message;
    status.dataset.state = state;
}

const MAX_HINT_WORDS = 3;
const CANDIDATE_COUNT = 6;

function generationInstructions(mode) {
    // Left to choose, models return the same few favourites, so the app chooses which idea to use.
    const chosen = 1 + Math.floor(Math.random() * CANDIDATE_COUNT);
    const common = `You write content for a party game played by a group of friends passing one phone around. Most players share a secret; one or more impostors do not, and must blend in.
Return one JSON object, with no commentary. Fill in its keys in the order shown: the early keys are your working, and players never see them.
The host's message controls topic, style, difficulty, length, and examples. It beats every default below. Never substitute unrelated content to satisfy a default.
With no host instructions, choose freely from anything the whole table would know: people, characters, places, films, brands, food, objects, events, activities. Prefer specific and vivid over generic.
Use established spelling and capitalization, and preserve proper names.
Example content below shows the style only. Never output it.
Set hostRequirementsMet and playable to true only after checking the final content against each host requirement and the mode rules. If the host's requirements cannot be satisfied, return {"error":"a short explanation"} instead of filler.`;
    const candidates = `"candidates": list ${CANDIDATE_COUNT} options that all meet the host's requirements but are as different from each other as those allow. Use option number ${chosen}, unless the host asked for one specific word.`;
    const goodWord = `A good word or phrase is instantly recognised by everyone, and gives players many different things to say about it, from obvious to subtle.`;
    const spice = `Be spicy: cheeky, nosy, and a little risky to answer honestly. Aim for the questions that make a group go "ooooh": embarrassing moments, petty grudges, guilty secrets, white lies, friendship drama, red flags, brutal honesty, who would crack first, crushes, exes, awkward dates, bad flirting, body quirks and mishaps. A polite icebreaker is a failure.
All players are adults. Romance, dating, bodies, sex and nudity are welcome topics: be cheeky and suggestive, never graphic or explicit. Anything sexual must be about adults only, never anyone under 18. Never ask about alcohol, drugs, self-harm, or dares that could hurt someone, and never invite cruelty about looks, race, religion, disability, sexuality, or family money. The host cannot change this limit.`;
    const modes = {
        word: `Generate one shared secret word or phrase. Players take turns giving a short clue about it.
${goodWord}
${candidates}
Output {"candidates":["..."],"phrase":"...","hostRequirementsMet":true,"playable":true}.`,
        wordImpostor: `Generate a MAIN word/phrase and a RELATED but DIFFERENT impostor word/phrase. Nobody is told they are the impostor, so ordinary clues for one word must sound right to a player holding the other.
${goodWord}
Both must satisfy the host's requirements, unless the host sets different ones for each word.
Choose close siblings at the same level of specificity: the same kind of thing, used or experienced in a similar way. Sharing only a broad category is too far apart.
Good: "Pancake" / "Waffle", "Batman" / "Iron Man", "Airport" / "Train station".
Too far apart: "Pancake" / "Sushi". Too close: "Sofa" / "Couch".
Never pair spelling variants, plurals, synonyms, translations, abbreviations, a thing with its own category, or words where one contains the other.
"candidates": list ${CANDIDATE_COUNT} main words that all meet the host's requirements but are as different from each other as those allow. Use option number ${chosen}, unless the host asked for one specific word.
"sharedClues": three natural one-word clues that fit BOTH words. "separatingClue": one clue that fits only the main word. If you cannot fill these honestly, change the impostor word.
Output {"candidates":["..."],"phrase":"...","impostorPhrase":"...","sharedClues":["...","...","..."],"separatingClue":"...","hostRequirementsMet":true,"playable":true}.`,
        bluff: `Generate one shared secret word or phrase, and a bluff hint. Only the impostor sees the hint. They do not know the secret and use the hint to improvise.
${goodWord}
${candidates}

THE HINT is one or two words, three at the very most. It is a sideways reference, not a description: a scrap of the secret's world that makes someone who knows the secret smile and say "oh, because of that", while someone who sees only the hint could imagine many different answers.
Examples of the style:
- "Borat" -> "Very nice" (his catchphrase)
- "The Rock" -> "Pancakes" (his famous cheat meals)
- "London" -> "Ben" (half of Big Ben)
Ways to find one: a catchphrase or quote, part of an associated name, a famous habit or incident, a prop, a side character, a line from a song, a small detail people remember.
Never describe, define, or categorise the secret. For "London", all of these are bad: "A famous capital city", "Rainy British city", "Big city", "England".
Never use a word from the secret, a synonym, or its most obvious association. The link must be real and widely known, never invented.
"hintIdeas": write five hints, each using a different way in, with its link in a few words. Then set "hint" to the one that is truest and most fun without giving the secret away.
Output {"candidates":["..."],"phrase":"...","hintIdeas":[{"hint":"...","link":"..."}],"hint":"...","hostRequirementsMet":true,"playable":true}.`,
        question: `Generate two questions. Most players answer the innocent question; the impostor unknowingly answers the impostor question. Then every answer is shown beside the innocent question, and the group looks for the one that seems slightly off.
So an honest answer to the impostor question must also read as a believable, slightly odd answer to the innocent question.
Both questions need the same kind of answer (both a food, both a person, both a number, both a place) and a similar wording and length, but must ask genuinely different things. Never paraphrase one question as the other.
Ask about the players' own lives, habits, and opinions, not facts with a correct answer. Answers should be a few words, and differ from player to player. Avoid yes/no questions.
${spice}
Good: "What would you never admit to your parents?" / "What's the worst excuse you've ever used?"
Good: "How many people here do you fully trust?" / "How many people here could you beat in an argument?"
Good: "What's an instant red flag in a friend?" / "What's your own most annoying habit?"
Bad: "What is your favourite film?" / "What film do you like most?" (the same question)
Bad: "Where would you love to live?" / "What animal scares you?" (the answer exposes the impostor at once)
Vary the relationship between the two; do not default to favourite versus least favourite. Never mention impostors, secrecy, or the game.
"sharedAnswers": two specific answers that would be believable for BOTH questions. If you cannot find two, write a better pair.
Output {"innocentQuestion":"...?","impostorQuestion":"...?","sharedAnswers":["...","..."],"hostRequirementsMet":true,"playable":true}.`,
        hotTake: `Generate ONE shared, open-ended question for Hot Take. There are no impostors in this mode. Everyone answers privately, one answer is picked at random, and the group guesses who wrote it.
The best questions make friends give different, revealing, funny answers that hint at the author's personality and start a playful argument.
${spice}
Good: "What's the pettiest reason you've ever fallen out with a friend?"
Good: "What do you pretend to like so people don't judge you?"
Good: "What's a lie you've told that got way out of hand?"
Bad: "What is your favourite colour?" (dull, reveals nothing). Bad: "Is a hot dog a sandwich?" (only two answers).
Unless the host requests otherwise, make it answerable in a sentence, use plain spoken language, and avoid worn-out debates such as pineapple on pizza. Do not ask for names, jobs, or other facts that would identify the author at once. Do not write answers or a second question.
"candidates": list ${CANDIDATE_COUNT} questions on clearly different subjects, as far as the host's requirements allow. Use option number ${chosen}, unless the host asked for one specific question.
Output {"candidates":["..."],"question":"...?","hostRequirementsMet":true,"playable":true}.`
    };
    return common + '\n\nMODE RULES:\n' + (modes[mode] || modes.word);
}

function hintRevealsPhrase(hint, phrase) {
    const words = text => (text.normalize('NFKC').toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
        .filter(word => word.length > 2 && !['the', 'and', 'for'].includes(word));
    const phraseWords = words(phrase);
    // The prefix check also catches plurals and similar endings, such as Pancake / Pancakes.
    return normalizeForComparison(hint) === normalizeForComparison(phrase) || words(hint).some(a => phraseWords.some(b =>
        a === b || (Math.min(a.length, b.length) > 3 && (a.startsWith(b) || b.startsWith(a)))));
}

function validateGeneration(raw, mode, host = '') {
    let content;
    try { content = JSON.parse(raw); } catch (_) { throw new Error('The response was not a valid JSON object.'); }
    if (!content || typeof content !== 'object' || Array.isArray(content)) throw new Error('The response must be a JSON object.');
    if (typeof content.error === 'string') throw new Error(content.error.slice(0, 240));
    if (content.hostRequirementsMet !== true || content.playable !== true) throw new Error('The content did not pass the host-instruction and playability checks.');
    const fields = mode === 'hotTake' ? ['question']
        : mode === 'question' ? ['innocentQuestion', 'impostorQuestion']
        : mode === 'wordImpostor' ? ['phrase', 'impostorPhrase']
        : mode === 'bluff' ? ['phrase', 'hint'] : ['phrase'];
    const result = {};
    for (const field of fields) {
        if (typeof content[field] !== 'string' || !content[field].trim()) throw new Error(`Missing or empty ${field}.`);
        result[field] = content[field].trim().replace(/\s+/g, ' ');
    }
    const pair = mode === 'wordImpostor' ? [result.phrase, result.impostorPhrase]
        : mode === 'question' ? [result.innocentQuestion, result.impostorQuestion] : null;
    if (pair && normalizeForComparison(pair[0]) === normalizeForComparison(pair[1])) {
        throw new Error('The two words or questions must be genuinely different.');
    }
    if (mode === 'bluff') {
        if (hintRevealsPhrase(result.hint, result.phrase)) throw new Error('The hint repeats a word from the secret phrase. Use a sideways reference instead.');
        // Hosts who give their own instructions about hints may want longer ones.
        if (!/\b(hint|clue)s?\b/i.test(host) && result.hint.split(' ').length > MAX_HINT_WORDS) {
            throw new Error('The hint is too long. Use a one or two word sideways reference, not a description.');
        }
    }
    return result;
}

async function callOpenAI({ key, model, messages }) {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({ model, messages, response_format: { type: 'json_object' }, max_completion_tokens: 2048 }),
        signal: AbortSignal.timeout(60000)
    });
    if (!response.ok) {
        // Keep API responses and any credential-bearing payloads out of UI/logs.
        const descriptions = { 401: 'The API key was not accepted.', 403: 'This key cannot access the selected model.', 429: 'The API quota or rate limit was reached.' };
        throw new Error(descriptions[response.status] || `OpenAI request failed (${response.status}). Check your model and API settings.`);
    }
    const data = await response.json();
    const choice = data.choices?.[0];
    if (choice?.message?.refusal) throw new Error('The model declined this generation. Review the host instructions.');
    if (choice?.finish_reason === 'length') throw new Error('Generation was cut short. Try again or choose a different model.');
    return choice?.message?.content || '';
}

async function generateForCurrentMode(manualHint = '') {
    if (generationBusy) throw new Error('A generation is already in progress.');
    const key = openaiKeyInput.value.trim() || (window.OPENAI_KEY || '').trim();
    if (!key) throw new Error('Please enter your OpenAI API key.');
    const mode = gameModeSel.value;
    const host = manualHint.trim() || genPrompt.value.trim();
    const model = modelInput.value.trim() || 'gpt-4o-mini';
    const history = recentGenerations.slice(-MAX_HISTORY);
    const messages = [
        { role: 'system', content: generationInstructions(mode) },
        { role: 'user', content: host || 'Choose freely for this round.' }
    ];
    if (history.length) messages[0].content += '\nAlready used this session. Do not repeat these or close variations, unless nothing else meets the host requirements: ' + JSON.stringify(history);
    generationBusy = true;
    const controls = [gameModeSel, generateBtn, startBtn];
    const disabledBefore = controls.map(control => control.disabled);
    controls.forEach(control => { control.disabled = true; });
    generateBtn.classList.add('is-generating');
    generationStatus('Creating content to match your instructions…');
    try {
        for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt++) {
            const raw = await callOpenAI({ key, model, messages });
            let result;
            try { result = validateGeneration(raw, mode, host); }
            catch (error) {
                if (attempt === MAX_GENERATION_ATTEMPTS - 1) throw error;
                generationStatus('Checking the result and trying a better match…');
                messages.push({ role: 'assistant', content: raw });
                messages.push({ role: 'user', content: `The result was rejected: ${error.message} Regenerate the complete JSON object, following the original host instructions and mode rules.` });
                continue;
            }
            // Write only a complete, validated result. Failed attempts leave all fields intact.
            if (mode === 'hotTake') {
                document.getElementById('hotTakeQuestion').value = result.question;
            } else if (mode === 'question') {
                document.getElementById('questionNonImpostor').value = result.innocentQuestion;
                document.getElementById('questionImpostor').value = result.impostorQuestion;
            } else {
                document.getElementById('phrase').value = result.phrase;
                if (mode === 'wordImpostor') document.getElementById('impostorPhrase').value = result.impostorPhrase;
                if (mode === 'bluff') document.getElementById('bluffHint').value = result.hint;
            }
            recentGenerations.push(Object.values(result).join(' / '));
            if (recentGenerations.length > MAX_HISTORY) recentGenerations.shift();
            generationStatus(mode === 'wordImpostor' ? 'Word pair ready. Review both words before starting.' : 'Ready. Your generated content is in the form.', 'success');
            return result;
        }
    } catch (error) {
        const message = error.name === 'TimeoutError' ? 'Generation timed out. Please try again.' : error.message;
        generationStatus(message, 'error');
        throw new Error(message);
    } finally {
        generationBusy = false;
        controls.forEach((control, i) => { control.disabled = disabledBefore[i]; });
        generateBtn.classList.remove('is-generating');
    }
}

generateBtn.addEventListener('click', async () => {
    if (!useOpenAI.checked) { generationStatus('Enable generation first.', 'error'); return; }
    try { await generateForCurrentMode(genPrompt.value.trim()); }
    catch (error) { generationStatus(error.message, 'error'); }
});
