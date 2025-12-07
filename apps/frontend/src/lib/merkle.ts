import { MerkleTree } from 'merkletreejs';
import keccak256 from 'keccak256';
import { encodePacked } from 'viem';

export interface MatchLeaf {
    matchIndex: number;
    playerA: string;
    playerB: string;
}

export class TournamentMerkleTree {
    private tree: MerkleTree;
    private leaves: Buffer[];

    constructor(matches: MatchLeaf[]) {
        this.leaves = matches.map(match => this.encodeLeaf(match));
        // sortPairs: true is important for OpenZeppelin compatibility
        this.tree = new MerkleTree(this.leaves, keccak256, { sortPairs: true });
    }

    private encodeLeaf(match: MatchLeaf): Buffer {
        // abi.encodePacked(matchIndex, playerA, playerB)
        const encoded = encodePacked(
            ['uint256', 'address', 'address'],
            [BigInt(match.matchIndex), match.playerA as `0x${string}`, match.playerB as `0x${string}`]
        );

        // We hash the encoded data to get the leaf
        return keccak256(encoded);
    }

    public getRoot(): string {
        return this.tree.getHexRoot();
    }

    public getProof(match: MatchLeaf): string[] {
        const leaf = this.encodeLeaf(match);
        return this.tree.getHexProof(leaf);
    }

    public getAllLeaves(): string[] {
        return this.leaves.map(l => '0x' + l.toString('hex'));
    }
}
