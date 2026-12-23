#!/usr/bin/env python3
"""
classify_questions.py
Classifies questions into the hierarchical subject/topic/subtopic taxonomy
defined in config/subjects.json and maps eligible examTags strictly using
verified syllabus subjects from config/exams.json.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CONFIG_DIR = ROOT / "config"

# Ordered keyword rules: (subject, topic, subtopic, regex)
SUBJECT_RULES: list[tuple[str, str, str, re.Pattern[str]]] = [
    ("Indian Constitution", "Constitutional Framework", "Fundamental Rights", re.compile(r"\b(fundamental right|article\s+\d+|preamble|directive principle|dpsp|amendment|schedule|citizenship|constituent assembly|constitution of india|भारतीय संविधान|मौलिक अधिकार|अनुच्छेद)\b", re.I)),
    ("Indian Polity", "Governance", "Parliament and State Legislatures", re.compile(r"\b(parliament|lok sabha|rajya sabha|president of india|prime minister|governor|supreme court|high court|panchayati raj|election commission|federalism|attorney general|cag|polity|civics|संसद|लोकसभा|राज्यसभा|राष्ट्रपति|प्रधानमंत्री|न्यायालय)\b", re.I)),
    ("Banking Awareness", "Banking System", "RBI and Monetary Tools", re.compile(r"\b(reserve bank|rbi|repo rate|reverse repo|crr|slr|npa|basel|ifsc|neft|rtgs|upi|monetary policy|commercial bank|banking|nabard|sebi|बैंक|रिजर्व बैंक)\b", re.I)),
    ("Indian Economy", "Macroeconomics", "National Income and GDP", re.compile(r"\b(gdp|gnp|inflation|fiscal policy|budget|gst|taxation|five year plan|niti aayog|balance of payment|unemployment|poverty|microeconomics|macroeconomics|economics|economy|supply and demand|अर्थव्यवस्था|मुद्रास्फीति|बजट)\b", re.I)),
    ("Uttar Pradesh General Knowledge", "UP Static", "UP History and Culture", re.compile(r"\b(uttar pradesh|lucknow|varanasi|prayagraj|allahabad|kanpur|agra|ayodhya|gorakhpur|mathura|उत्तर प्रदेश|लखनऊ|वाराणसी|प्रयागराज)\b", re.I)),
    ("Indian History", "Ancient India", "Indus Valley Civilization", re.compile(r"\b(indus valley|harappa|mohenjo|vedic|buddhism|jainism|maurya|ashoka|gupta|sangam|हड़प्पा|मौर्य|गुप्त|अशोक)\b", re.I)),
    ("Indian History", "Medieval India", "Mughal Empire", re.compile(r"\b(mughal|akbar|babur|aurangzeb|delhi sultanate|tughlaq|khilji|maratha|shivaji|vijayanagara|bhakti|sufi|मुगल|अकबर|सल्तनत|शिवाजी)\b", re.I)),
    ("Indian History", "Modern India", "Indian National Movement", re.compile(r"\b(revolt of 1857|gandhi|nehru|subhas|indian national congress|quit india|british|east india company|viceroy|governor general|non-cooperation|civil disobedience|swaraj|independence|1857|गांधी|अंग्रेज|स्वतंत्रता)\b", re.I)),
    ("Indian Geography", "Physical Geography of India", "Rivers and Drainage", re.compile(r"\b(ganga|yamuna|brahmaputra|godavari|narmada|himalaya|western ghats|deccan|monsoon|india.*river|national park|wildlife sanctuary|census of india|states of india|indian geography|गंगा|हिमालय|मानसून)\b", re.I)),
    ("World Geography", "Physical World", "Solar System and Earth", re.compile(r"\b(continent|ocean|equator|latitude|longitude|volcano|earthquake|tectonic|desert|sahara|amazon|nile|mountain range|capital of|currency of|strait|atmosphere|lithosphere|hydrosphere|solar system|planet|astronomy|geography|महाद्वीप|महासागर|ग्रह|राजधानी)\b", re.I)),
    ("Environmental Science", "Ecology", "Ecosystems", re.compile(r"\b(ecosystem|biodiversity|greenhouse|global warming|climate change|ozone|pollution|deforestation|sustainable|conservation|kyoto|paris agreement|ramsar|wetland|food chain|habitat|ecology|environment|पर्यावरण|पारिस्थितिकी|प्रदूषण)\b", re.I)),
    ("Computer Awareness", "Fundamentals", "Hardware and Software", re.compile(r"\b(cpu|ram|rom|operating system|compiler|algorithm|binary|http|https|tcp/ip|ip address|database|sql|html|css|python|javascript|cyber|malware|encryption|firewall|computer|byte|kilobyte|ssd|processor|कंप्यूटर|सॉफ्टवेयर|हार्डवेयर)\b", re.I)),
    ("Biology", "Human Biology", "Cell Biology", re.compile(r"\b(cell|dna|rna|gene|chromosome|mitosis|meiosis|protein|enzyme|hormone|vitamin|blood|heart|lung|brain|kidney|liver|digestive|respiratory|photosynthesis|bacteria|virus|fungi|species|organism|evolution|ecology|plant|animal|biology|anatomy|medicine|disease|vaccine|immunity|insulin|कोशिका|विटामिन|रक्त|पौध|जीवविज्ञान)\b", re.I)),
    ("Chemistry", "Physical Chemistry", "Atomic Structure", re.compile(r"\b(atom|molecule|element|periodic table|compound|acid|base|salt|ph value|oxidation|reduction|catalyst|polymer|hydrocarbon|alkane|alkene|molarity|electron|proton|neutron|isotope|chemical|reaction|alloy|metal|non-metal|chemistry|carbon|oxygen|hydrogen|nitrogen|sodium|calcium|परमाणु|अम्ल|क्षार|रसायन)\b", re.I)),
    ("Physics", "Classical Mechanics", "Motion and Forces", re.compile(r"\b(velocity|acceleration|force|newton|momentum|friction|gravity|gravitation|joule|watt|energy|power|pressure|thermodynamics|frequency|wavelength|optics|lens|mirror|refraction|reflection|electricity|voltage|current|resistance|ohm|magnetic|quantum|photon|physics|SI unit|वेग|त्वरण|बल|ऊर्जा|प्रकाश|विद्युत|भौतिकी)\b", re.I)),
    ("Quantitative Aptitude", "Arithmetic", "Percentage", re.compile(r"\b(percent|%|profit|loss|simple interest|compound interest|ratio|proportion|average|speed|distance|time and work|lcm|hcf|prime number|equation|polynomial|triangle|circle|radius|area|volume|perimeter|trigonometry|sin\s|cos\s|tan\s|probability|permutation|combination|divide|multiply|subtract|sum of|how many|calculate|evaluate|solve for|\d+\s*[+\-*/=]\s*\d+|प्रतिशत|लाभ|हानि|औसत|अनुपात)\b", re.I)),
    ("Logical Reasoning", "Verbal Reasoning", "Analogies", re.compile(r"\b(next number in the series|missing number|coding|decoding|blood relation|brother of|sister of|syllogism|conclusions?:|seating arrangement|facing north|odd one out|analogy|mirror image|water image|श्रृंखला|तर्क)\b", re.I)),
    ("English Language", "Grammar", "Parts of Speech", re.compile(r"\b(synonym|antonym|idiom|phrase|passive voice|active voice|indirect speech|direct speech|tense|noun|verb|adjective|adverb|preposition|conjunction|spelling|grammar|sentence|passage|blank)\b", re.I)),
    ("Hindi Language", "व्याकरण (Grammar)", "संधि", re.compile(r"\b(संधि|समास|अलंकार|पर्यायवाची|विलोम|मुहावरा|लोकोक्ति|तत्सम|तद्भव|वर्तनी|कारक|छंद|रस)\b", re.I)),
]

# Direct mapping hints from known benchmark subject/category strings
SOURCE_SUBJECT_MAP: dict[str, tuple[str, str, str]] = {
    "anatomy": ("Biology", "Human Biology", "Skeleton and Muscles"),
    "astronomy": ("World Geography", "Physical World", "Solar System and Earth"),
    "biology": ("Biology", "Botany and Zoology", "Cell Biology"),
    "chemistry": ("Chemistry", "Physical Chemistry", "Atomic Structure"),
    "physics": ("Physics", "Classical Mechanics", "Motion and Forces"),
    "mathematics": ("Quantitative Aptitude", "Arithmetic", "Number System"),
    "math": ("Quantitative Aptitude", "Arithmetic", "Number System"),
    "economics": ("Indian Economy", "Macroeconomics", "National Income and GDP"),
    "history": ("Indian History", "Modern India", "Indian National Movement"),
    "world history": ("General Knowledge", "Miscellaneous", "World Trivia"),
    "geography": ("World Geography", "Physical World", "Landforms"),
    "computer": ("Computer Awareness", "Fundamentals", "Hardware and Software"),
    "computer_science": ("Computer Awareness", "Applications and Networking", "Programming Concepts"),
    "computer security": ("Computer Awareness", "Applications and Networking", "Cybersecurity"),
    "political science": ("Indian Polity", "Governance", "Parliament and State Legislatures"),
    "government": ("Indian Polity", "Governance", "Public Administration"),
    "politics": ("Indian Polity", "Governance", "Parliament and State Legislatures"),
    "law": ("Indian Constitution", "Constitutional Framework", "Constitutional Framework"),
    "science": ("Physics", "Classical Mechanics", "Units and Measurements"),
    "general knowledge": ("General Knowledge", "Static GK", "Miscellaneous"),
    "english": ("English Language", "Grammar", "Parts of Speech"),
    "hindi": ("Hindi Language", "व्याकरण (Grammar)", "संधि"),
    "reasoning": ("Logical Reasoning", "Verbal Reasoning", "Analogies"),
    "logical": ("Logical Reasoning", "Verbal Reasoning", "Analogies"),
    "environment": ("Environmental Science", "Ecology", "Ecosystems"),
    "sports": ("General Knowledge", "Static GK", "Sports"),
    "entertainment": ("General Knowledge", "Miscellaneous", "World Trivia"),
    "art": ("General Knowledge", "Static GK", "Art and Culture"),
    "music": ("General Knowledge", "Static GK", "Dances and Music"),
    "mythology": ("General Knowledge", "Static GK", "Art and Culture"),
    "animals": ("Biology", "Botany and Zoology", "Classification of Organisms"),
    "vehicles": ("General Knowledge", "Miscellaneous", "Inventions and Discoveries"),
    "books": ("General Knowledge", "Static GK", "Books and Authors"),
    "celebrities": ("General Knowledge", "Miscellaneous", "Famous Personalities"),
    "medicine": ("Biology", "Human Biology", "Diseases and Immunity"),
    "nutrition": ("Biology", "Human Biology", "Vitamins and Nutrition"),
    "virology": ("Biology", "Botany and Zoology", "Microbiology"),
    "genetics": ("Biology", "Botany and Zoology", "Genetics and Evolution"),
    "biochemistry": ("Chemistry", "Organic Chemistry", "Everyday Chemistry"),
    "pharmacology": ("Biology", "Human Biology", "Diseases and Immunity"),
    "microbiology": ("Biology", "Botany and Zoology", "Microbiology"),
    "pathology": ("Biology", "Human Biology", "Diseases and Immunity"),
    "physiology": ("Biology", "Human Biology", "Digestive System"),
    "psychology": ("General Knowledge", "Miscellaneous", "World Trivia"),
    "sociology": ("General Awareness", "National Affairs", "Policies and Acts"),
    "management": ("General Awareness", "National Affairs", "Policies and Acts"),
    "marketing": ("Indian Economy", "Markets and Trade", "Industry and Services"),
    "business": ("Indian Economy", "Markets and Trade", "Industry and Services"),
    "finance": ("Banking Awareness", "Banking System", "Financial Markets"),
    "accounting": ("Banking Awareness", "Banking System", "Financial Markets"),
    "logical fallacies": ("Logical Reasoning", "Verbal Reasoning", "Statements and Conclusions"),
    "formal logic": ("Logical Reasoning", "Verbal Reasoning", "Syllogism"),
}


def load_exam_syllabus_map() -> dict[str, list[str]]:
    exams_file = CONFIG_DIR / "exams.json"
    data = json.loads(exams_file.read_text(encoding="utf-8"))
    mapping: dict[str, list[str]] = {}
    for exam in data.get("exams", []):
        code = exam["code"]
        for subj in exam.get("syllabusSubjects", []):
            mapping.setdefault(subj, []).append(code)
    return mapping


def classify_subject_topic(question: dict[str, Any], hint_subject: str | None = None) -> tuple[str, str, str]:
    # 1. Check explicit hint from dataset metadata
    if hint_subject:
        hlow = hint_subject.lower().replace("_", " ").strip()
        for key, triple in SOURCE_SUBJECT_MAP.items():
            if key in hlow:
                return triple

    # 2. If question already has a valid subject from extraction, keep it unless generic
    existing_subj = question.get("subject")
    if existing_subj and existing_subj not in {"General", "Other", "Unknown", "General Knowledge", "General Science"}:
        return (
            existing_subj,
            question.get("topic") or "General",
            question.get("subtopic") or "General",
        )

    # 3. Keyword classification on question text (en + hi)
    text = f"{question.get('question', {}).get('en') or ''} {question.get('question', {}).get('hi') or ''}"
    for subj, topic, subtopic, pattern in SUBJECT_RULES:
        if pattern.search(text):
            return (subj, topic, subtopic)

    # 4. Fallback
    if existing_subj:
        return (existing_subj, question.get("topic") or "Miscellaneous", question.get("subtopic") or "Miscellaneous")
    return ("General Knowledge", "Miscellaneous", "World Trivia")


def attach_exam_tags(subject: str, syllabus_map: dict[str, list[str]], existing_tags: list[str] | None = None) -> list[str]:
    """
    Attach exam tags ONLY when the question's subject is part of the verified
    syllabus for those examinations.
    """
    tags = set(existing_tags or [])
    for code in syllabus_map.get(subject, []):
        tags.add(code)
    return sorted(tags)


def classify_record(record: dict[str, Any], syllabus_map: dict[str, list[str]], hint_subject: str | None = None) -> dict[str, Any]:
    subj, topic, subtopic = classify_subject_topic(record, hint_subject=hint_subject)
    record["subject"] = subj
    record["topic"] = topic
    record["subtopic"] = subtopic
    record["examTags"] = attach_exam_tags(subj, syllabus_map, record.get("examTags"))
    return record
