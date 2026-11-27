let hotTakeRound = null;

function startHotTakeRound() {
    hotTakeRound = {
        question: document.getElementById('hotTakeQuestion').value.trim(),
        stage: 'answering',
        author: null,
        answer: '',
        guess: null
    };
    roundWords = { mode: 'hotTake' };
    roles = Array(players.length).fill('normal');
    assassinTargets = {};
    followerTargets = {};
    currentSeerRoundMode = null;
    votingActive = false;
    allViewed = false;
    current = 0;
    players.forEach(player => { player.answer = null; });
    summaryContainer.innerHTML = '';
    setupCard.style.display = 'none';
    playCard.style.display = 'block';
    updatePlay();
}

function revealHotTakeQuestion() {
    if (hotTakeRound?.stage !== 'answering') return;
    const answeringPlayer = current;
    wordBox.innerHTML = `<div style="width:100%;text-align:left">
        ${gameArt('hotTake')}
        <div class="muted">The question for everyone</div>
        <div class="hot-take-question"><strong>${escapeHtml(hotTakeRound.question)}</strong></div>
        <label for="hotTakeAnswer">Your private answer</label>
        <textarea id="hotTakeAnswer" rows="4" placeholder="What’s your take?"></textarea>
        <div id="hotTakeAnswerError" class="hint answer-error" role="status"></div>
        <button id="submitHotTakeAnswer" type="button">Save answer & hide</button>
        <p class="hint">Keep your answer to yourself. If it gets picked, keep a poker face!</p>
    </div>`;
    revealBtn.disabled = true;
    nextBtn.disabled = true;
    document.getElementById('submitHotTakeAnswer').addEventListener('click', () => {
        if (hotTakeRound?.stage !== 'answering' || current !== answeringPlayer || players[current].answer !== null) return;
        const answer = document.getElementById('hotTakeAnswer').value.trim();
        if (!answer) {
            document.getElementById('hotTakeAnswerError').textContent = 'Write an answer before passing the phone.';
            return;
        }
        players[current].answer = answer;
        if (players.every(player => player.answer !== null)) {
            // Select exactly once; repainting the shared screen must not pick a new author.
            hotTakeRound.author = pickFromArray(players.map((_, index) => index));
            hotTakeRound.answer = players[hotTakeRound.author].answer;
            hotTakeRound.stage = 'sharing';
            allViewed = true;
        } else {
            current++;
        }
        updatePlay();
    });
}

function updateHotTakePlay() {
    revealBtn.disabled = true;
    nextBtn.disabled = true;
    endBtn.style.display = 'none';
    document.getElementById('questionActions').style.display = 'none';
    summaryContainer.innerHTML = '';
    currentLabel.textContent = 'Hot Take';
    progress.textContent = players.length + ' / ' + players.length;
    if (hotTakeRound.stage === 'sharing') {
        wordBox.innerHTML = `<div class="handoff">${gameArt('discussion')}
            <div class="handoff-name">Bring everyone together</div>
            <div class="muted">All answers are saved. Share the screen before showing the chosen answer.</div>
            <button id="showHotTake" type="button" style="margin-top:18px">Show the chosen answer</button>
        </div>`;
        document.getElementById('showHotTake').addEventListener('click', () => {
            if (hotTakeRound?.stage !== 'sharing') return;
            hotTakeRound.stage = 'guessing';
            showHotTakeGuess();
        });
    } else if (hotTakeRound.stage === 'guessing') {
        showHotTakeGuess();
    }
}

function hotTakeAnswerMarkup() {
    return `<div class="muted">${escapeHtml(hotTakeRound.question)}</div>
        <blockquote class="hot-take-answer">“${escapeHtml(hotTakeRound.answer)}”</blockquote>`;
}

function showHotTakeGuess() {
    currentLabel.textContent = 'Whose answer is it?';
    wordBox.innerHTML = `<div style="width:100%;text-align:left">${gameArt('hotTake')}
        ${hotTakeAnswerMarkup()}
        <strong>Who wrote this?</strong>
        <div class="hint">Discuss together, then make one group guess. The author should keep a poker face.</div>
        <div id="hotTakeChoices" class="vote-options"></div>
        <div id="hotTakeConfirmation" aria-live="polite"></div>
    </div>`;
    const options = document.getElementById('hotTakeChoices');
    players.forEach((_, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ghost vote-choice';
        button.textContent = playerName(index);
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => {
            if (hotTakeRound?.stage !== 'guessing') return;
            hotTakeRound.guess = index;
            options.querySelectorAll('button').forEach(option => option.setAttribute('aria-pressed', String(option === button)));
            document.getElementById('hotTakeConfirmation').innerHTML = `<div class="hint" style="margin-top:16px">Lock in ${escapeHtml(playerName(index))}? This is the group’s final guess.</div>
                <div class="hot-take-actions"><button id="confirmHotTakeGuess" type="button">Lock guess & reveal author</button></div>`;
            document.getElementById('confirmHotTakeGuess').addEventListener('click', () => finishHotTakeGuess(index));
        });
        options.appendChild(button);
    });
}

function matchingHotTakeAnswer(first, second) {
    const normalize = answer => String(answer).normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
    return normalize(first) === normalize(second);
}

function finishHotTakeGuess(guess) {
    if (hotTakeRound?.stage !== 'guessing' || hotTakeRound.guess !== guess) return;
    const author = hotTakeRound.author;
    // Identical answers are indistinguishable, so another matching author also counts.
    const correct = matchingHotTakeAnswer(players[guess].answer, hotTakeRound.answer);
    hotTakeRound.stage = 'complete';
    const title = correct ? 'The group wins!' : `${playerName(author)} wins!`;
    const detail = correct && guess !== author
        ? `${playerName(guess)} wrote the same answer, so your guess counts. The selected answer came from ${playerName(author)}.`
        : `You guessed ${playerName(guess)}. The answer was written by ${playerName(author)}.`;
    currentLabel.textContent = 'Hot Take — round over';
    wordBox.innerHTML = `<div class="handoff" role="status">${gameArt('trophy')}
        <div class="handoff-name">${escapeHtml(title)}</div>
        ${hotTakeAnswerMarkup()}
        <div>${escapeHtml(detail)}</div>
        <div class="hot-take-actions"><button id="backToSetup" type="button">Back to setup</button></div>
    </div>`;
    document.getElementById('backToSetup').addEventListener('click', () => {
        hotTakeRound = null;
        roundWords = null;
        allViewed = false;
        wordBox.innerHTML = '';
        summaryContainer.innerHTML = '';
        playCard.style.display = 'none';
        setupCard.style.display = 'block';
    });
}
