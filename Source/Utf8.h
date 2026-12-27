#pragma once
#include <JuceHeader.h>
// juce::String(const char*) is not UTF-8 aware: accents/ellipsis would show as mojibake ("Ã¡"). Wrap non-ASCII literals.
#define KRICKER_U8(x) juce::String(juce::CharPointer_UTF8(x))
