/*
Gate B missing audio SQL template.
OSS paths aligned to the actual uploaded directories: word/gate_b_missing_audio/uk/ and word/gate_b_missing_audio/us/.
Recommended: use UK file as EN_url and US file as US_url.
Do not execute before verifying uploaded OSS URLs return audio/mpeg.
*/

-- word: a / occurrences: 2
UPDATE study_words
SET EN_url = 'http://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/uk/a__youdao_uk.mp3',
    US_url = 'http://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/us/a__youdao_us.mp3'
WHERE LOWER(TRIM(word)) = LOWER('a')
  AND IFNULL(deleted, 0) = 0;

-- word: café / occurrences: 1
UPDATE study_words
SET EN_url = 'http://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/uk/cafe__youdao_uk.mp3',
    US_url = 'http://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/us/cafe__youdao_us.mp3'
WHERE LOWER(TRIM(word)) = LOWER('café')
  AND IFNULL(deleted, 0) = 0;

-- word: I / occurrences: 5
UPDATE study_words
SET EN_url = 'http://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/uk/i__youdao_uk.mp3',
    US_url = 'http://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/us/i__youdao_us.mp3'
WHERE LOWER(TRIM(word)) = LOWER('I')
  AND IFNULL(deleted, 0) = 0;

-- word: word / occurrences: 6
UPDATE study_words
SET EN_url = 'http://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/uk/word__youdao_uk.mp3',
    US_url = 'http://mrzai.oss-cn-shenzhen.aliyuncs.com/word/gate_b_missing_audio/us/word__youdao_us.mp3'
WHERE LOWER(TRIM(word)) = LOWER('word')
  AND IFNULL(deleted, 0) = 0;

