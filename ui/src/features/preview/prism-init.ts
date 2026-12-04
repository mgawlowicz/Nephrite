import Prism from 'prismjs/components/prism-core';

// Ensure Prism is global immediately so that following components can attach to it.
if (typeof window !== 'undefined') {
    (window as unknown as Record<string, unknown>).Prism = Prism;
}

export default Prism;
