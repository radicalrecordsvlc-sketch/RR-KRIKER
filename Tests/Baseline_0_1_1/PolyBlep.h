// Test copy: include guard instead of #pragma once. GCC/Clang treat byte-identical files as one
// under #pragma once and would skip this copy (it must also land in namespace sting_old).
#ifndef STING_BASELINE_0_1_1_POLYBLEP_H
#define STING_BASELINE_0_1_1_POLYBLEP_H
/*
 Altered extract of PolyBLEP by Martin Finke, ported from the Jesusonic code by Tale.
 https://github.com/martinfinke/PolyBLEP — PolyBLEP.cpp, blep() helper only.
 Original helper adapted from "Phaseshaping Oscillator Algorithms for Musical Sound
 Synthesis" by Jari Kleimola, Victor Lazzarini, Joseph Timoney and Vesa Valimaki.
 Changes: standalone namespace, renamed function, no other upstream code included.

 Permission has been granted to release this port under the WDL/IPlug license:

 This software is provided 'as-is', without any express or implied warranty. In no
 event will the authors be held liable for any damages arising from the use of
 this software.
 Permission is granted to anyone to use this software for any purpose, including
 commercial applications, and to alter it and redistribute it freely, subject to
 the following restrictions:
 1. The origin of this software must not be misrepresented; you must not claim
 that you wrote the original software. If you use this software in a product,
 an acknowledgment in the product documentation would be appreciated but is not required.
 2. Altered source versions must be plainly marked as such, and must not be
 misrepresented as being the original software.
 3. This notice may not be removed or altered from any source distribution.
*/
namespace sting {
inline double polyBlep(double t,double dt){
 if(t<dt){const double x=t/dt-1;return -x*x;}
 if(t>1-dt){const double x=(t-1)/dt+1;return x*x;}
 return 0;
}
}
#endif
